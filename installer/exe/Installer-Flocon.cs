// Flocon : l'installateur à double-cliquer, pour installer Flocon chez des amis.
// Il télécharge la dernière version publiée (Flocon-installation.zip), la décompresse dans le dossier temporaire
// et lance l'installation habituelle (installer\installer.ps1), qui pose les questions et crée le compte de l'enfant.
// Compilé sur Windows par GitHub Actions (release.yml) avec le csc du .NET Framework, sans rien à installer.
using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;

class InstallerFlocon
{
    const string Zip = "https://github.com/ruizjonathan1988-web/pc-enfant-/releases/latest/download/Flocon-installation.zip";

    static int Main()
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        Console.Title = "Installation de Flocon";
        Console.WriteLine();
        Console.WriteLine("   Flocon · un ordinateur qui apprend à s'en passer");
        Console.WriteLine();
        try
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            string dossier = Path.Combine(Path.GetTempPath(), "flocon-source");
            string zip = Path.Combine(Path.GetTempPath(), "Flocon-installation.zip");
            Console.WriteLine("   Téléchargement de la dernière version de Flocon…");
            using (var web = new WebClient()) web.DownloadFile(Zip, zip);
            if (Directory.Exists(dossier)) Directory.Delete(dossier, true);
            Console.WriteLine("   Décompression…");
            ZipFile.ExtractToDirectory(zip, dossier);
            string script = Path.Combine(dossier, "Flocon", "installer", "installer.ps1");
            if (!File.Exists(script)) throw new Exception("l'archive ne contient pas installer.ps1");
            Console.WriteLine("   C'est parti : répondez aux questions de l'installation.");
            Console.WriteLine();
            var p = Process.Start(new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = "-NoProfile -ExecutionPolicy Bypass -File \"" + script + "\"",
                UseShellExecute = false,
                WorkingDirectory = Path.GetDirectoryName(script)
            });
            p.WaitForExit();
            return p.ExitCode;
        }
        catch (Exception e)
        {
            Console.WriteLine();
            Console.WriteLine("   L'installation n'a pas pu se faire : " + e.Message);
            Console.WriteLine("   Vérifiez la connexion Internet, puis relancez ce programme.");
            Console.WriteLine();
            Console.Write("   Entrée pour fermer");
            Console.ReadLine();
            return 1;
        }
    }
}
