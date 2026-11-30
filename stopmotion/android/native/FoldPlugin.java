package fr.f3df.stopmotion;

// Pliure de l'écran (mode « à moitié fermé ») et écran de devant (mode deux écrans)
// pour les pliables : Galaxy Z Fold, Pixel Fold… via Jetpack WindowManager.

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Rect;
import android.os.Binder;
import android.util.Base64;
import android.widget.FrameLayout;
import android.widget.ImageView;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.window.area.WindowAreaCapability;
import androidx.window.area.WindowAreaController;
import androidx.window.area.WindowAreaInfo;
import androidx.window.area.WindowAreaPresentationSessionCallback;
import androidx.window.area.WindowAreaSessionPresenter;
import androidx.window.java.area.WindowAreaControllerCallbackAdapter;
import androidx.window.java.layout.WindowInfoTrackerCallbackAdapter;
import androidx.window.layout.DisplayFeature;
import androidx.window.layout.FoldingFeature;
import androidx.window.layout.WindowInfoTracker;
import androidx.window.layout.WindowLayoutInfo;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;
import java.util.concurrent.Executor;

@CapacitorPlugin(name = "Fold")
public class FoldPlugin extends Plugin implements WindowAreaPresentationSessionCallback {
    private Executor main;
    private WindowInfoTrackerCallbackAdapter tracker;
    private final androidx.core.util.Consumer<WindowLayoutInfo> layoutListener = this::onLayout;
    private WindowAreaControllerCallbackAdapter areas;
    private final androidx.core.util.Consumer<List<WindowAreaInfo>> areaListener = this::onAreas;
    private WindowAreaInfo rear;
    private String frontStatus = "unsupported";
    private WindowAreaSessionPresenter session;
    private ImageView frontImage;
    private JSObject last = new JSObject();

    @Override
    public void load() {
        main = ContextCompat.getMainExecutor(getContext());
        last.put("state", "flat");
        last.put("front", frontStatus);
        try {
            tracker = new WindowInfoTrackerCallbackAdapter(WindowInfoTracker.getOrCreate(getActivity()));
            tracker.addWindowLayoutInfoListener(getActivity(), main, layoutListener);
        } catch (Throwable t) { /* pas un pliable */ }
        try {
            areas = new WindowAreaControllerCallbackAdapter(WindowAreaController.getOrCreate());
            areas.addWindowAreaInfoListListener(main, areaListener);
        } catch (Throwable t) { /* mode deux écrans absent */ }
    }

    @Override
    protected void handleOnDestroy() {
        try { if (tracker != null) tracker.removeWindowLayoutInfoListener(layoutListener); } catch (Throwable t) { }
        try { if (areas != null) areas.removeWindowAreaInfoListListener(areaListener); } catch (Throwable t) { }
        if (session != null) session.close();
        super.handleOnDestroy();
    }

    private void onLayout(WindowLayoutInfo info) {
        JSObject o = new JSObject();
        o.put("state", "flat");
        for (DisplayFeature f : info.getDisplayFeatures()) {
            if (!(f instanceof FoldingFeature)) continue;
            FoldingFeature ff = (FoldingFeature) f;
            boolean half = ff.getState() == FoldingFeature.State.HALF_OPENED;
            boolean horizontal = ff.getOrientation() == FoldingFeature.Orientation.HORIZONTAL;
            o.put("state", half ? "half" : "flat");
            o.put("orientation", horizontal ? "horizontal" : "vertical");
            // position de la charnière en pixels CSS, mesurée depuis le haut (ou la gauche) de la page
            Rect b = ff.getBounds();
            int[] loc = new int[2];
            try { getBridge().getWebView().getLocationInWindow(loc); } catch (Throwable t) { }
            float d = getContext().getResources().getDisplayMetrics().density;
            o.put("pos", horizontal ? (b.centerY() - loc[1]) / d : (b.centerX() - loc[0]) / d);
        }
        o.put("front", frontStatus);
        last = o;
        notifyListeners("fold", o, true);
    }

    private void onAreas(List<WindowAreaInfo> infos) {
        rear = null;
        frontStatus = "unsupported";
        for (WindowAreaInfo i : infos) {
            if (i.getType().equals(WindowAreaInfo.Type.TYPE_REAR_FACING)) {
                rear = i;
                WindowAreaCapability cap = i.getCapability(WindowAreaCapability.Operation.OPERATION_PRESENT_ON_AREA);
                if (cap != null) {
                    WindowAreaCapability.Status s = cap.getStatus();
                    if (s.equals(WindowAreaCapability.Status.WINDOW_AREA_STATUS_AVAILABLE)) frontStatus = "available";
                    else if (s.equals(WindowAreaCapability.Status.WINDOW_AREA_STATUS_ACTIVE)) frontStatus = "active";
                    else if (s.equals(WindowAreaCapability.Status.WINDOW_AREA_STATUS_UNAVAILABLE)) frontStatus = "unavailable";
                }
                break;
            }
        }
        if (session != null) frontStatus = "active";
        last.put("front", frontStatus);
        notifyListeners("fold", last, true);
    }

    @PluginMethod
    public void get(PluginCall call) { call.resolve(last); }

    @PluginMethod
    public void startFront(PluginCall call) {
        if (session != null) { call.resolve(); return; }
        if (rear == null || areas == null || !"available".equals(frontStatus)) {
            call.reject("Écran de devant indisponible (" + frontStatus + ")");
            return;
        }
        main.execute(() -> {
            try {
                Binder token = rear.getToken();
                areas.presentContentOnWindowArea(token, getActivity(), main, this);
                call.resolve();
            } catch (Throwable t) { call.reject(String.valueOf(t.getMessage())); }
        });
    }

    @PluginMethod
    public void stopFront(PluginCall call) {
        main.execute(() -> { if (session != null) session.close(); call.resolve(); });
    }

    // Image envoyée par la page (JPEG en base64), affichée plein écran sur l'écran de devant.
    @PluginMethod
    public void frame(PluginCall call) {
        String data = call.getString("data");
        if (data == null || frontImage == null) { call.resolve(); return; }
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            main.execute(() -> { if (frontImage != null && bmp != null) frontImage.setImageBitmap(bmp); });
        } catch (Throwable t) { }
        call.resolve();
    }

    @Override
    public void onSessionStarted(@NonNull WindowAreaSessionPresenter s) {
        session = s;
        FrameLayout root = new FrameLayout(s.getContext());
        root.setBackgroundColor(Color.BLACK);
        frontImage = new ImageView(s.getContext());
        frontImage.setScaleType(ImageView.ScaleType.FIT_CENTER);
        root.addView(frontImage, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        s.setContentView(root);
        frontStatus = "active";
        last.put("front", frontStatus);
        notifyListeners("fold", last, true);
    }

    @Override
    public void onSessionEnded(@Nullable Throwable t) {
        session = null;
        frontImage = null;
        frontStatus = rear != null ? "available" : "unsupported";
        last.put("front", frontStatus);
        if (t != null) last.put("frontError", String.valueOf(t.getMessage()));
        notifyListeners("fold", last, true);
    }

    @Override
    public void onContainerVisibilityChanged(boolean isVisible) { }
}
