// Off Duty.exe: starts the game without showing a console window.
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

static class Launcher {
    [STAThread]
    static int Main(string[] args) {
        string home = AppDomain.CurrentDomain.BaseDirectory;
        string node = Path.Combine(home, "runtime", "node.exe");
        string main = Path.Combine(home, "game", "server", "main.js");
        if (!File.Exists(node) || !File.Exists(main)) {
            return Fail("Some game files are missing. Unzip the whole Off Duty folder first, then run this again.");
        }
        ProcessStartInfo info = new ProcessStartInfo(node, "\"" + main + "\" " + string.Join(" ", args));
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        info.RedirectStandardError = true;
        info.WorkingDirectory = home;
        try {
            using (Process game = Process.Start(info)) {
                string errors = game.StandardError.ReadToEnd();
                game.WaitForExit();
                if (game.ExitCode != 0) return Fail("Off Duty stopped working.\n\n" + errors);
                return 0;
            }
        } catch (Exception e) {
            return Fail(e.Message);
        }
    }

    static int Fail(string why) {
        MessageBox.Show(why, "Off Duty", MessageBoxButtons.OK, MessageBoxIcon.Error);
        return 1;
    }
}
