using System;
using System.Windows.Forms;

namespace DuckCatcher;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        try
        {
            Application.Run(new MainForm());
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"Khong the khoi dong DUCK CATCHER 3D:\n{ex.Message}",
                "DUCK CATCHER - Thawnnn",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
        }
    }
}
