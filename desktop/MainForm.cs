using System;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace DuckCatcher;

public sealed class MainForm : Form
{
    private readonly WebView2 webView;
    private bool isFullscreen;
    private FormBorderStyle prevBorderStyle = FormBorderStyle.Sizable;
    private FormWindowState prevWindowState = FormWindowState.Normal;
    private Rectangle prevBounds;

    public MainForm()
    {
        Text = "DUCK CATCHER – Cuộc Đua Bắt Vịt • by Thawnnn";
        ClientSize = new Size(1280, 720);
        MinimumSize = new Size(960, 560);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(13, 47, 74);

        using var icoStream = Assembly.GetExecutingAssembly().GetManifestResourceStream("DuckCatcher.app.ico");
        if (icoStream != null)
        {
            Icon = new Icon(icoStream);
        }

        webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(255, 13, 47, 74),
        };
        Controls.Add(webView);

        Load += async (_, _) => await InitializeWebViewAsync();
    }

    protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
    {
        if (keyData == Keys.F11)
        {
            ToggleFullscreen();
            return true;
        }
        return base.ProcessCmdKey(ref msg, keyData);
    }

    private void ToggleFullscreen()
    {
        if (!isFullscreen)
        {
            prevBorderStyle = FormBorderStyle;
            prevWindowState = WindowState;
            prevBounds = Bounds;
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Normal;
            Bounds = Screen.FromControl(this).Bounds;
            isFullscreen = true;
        }
        else
        {
            FormBorderStyle = prevBorderStyle;
            WindowState = prevWindowState;
            if (prevWindowState == FormWindowState.Normal)
            {
                Bounds = prevBounds;
            }
            isFullscreen = false;
        }
    }

    private static string EnsureOfflineAssetsExtracted(string baseDataDir)
    {
        string wwwDir = Path.Combine(baseDataDir, "www");
        string stampFile = Path.Combine(baseDataDir, "www.stamp");

        using var resStream = Assembly.GetExecutingAssembly().GetManifestResourceStream("DuckCatcher.www.zip")
            ?? throw new InvalidOperationException("Missing embedded web bundle.");

        string exePath = Environment.ProcessPath ?? string.Empty;
        long exeTicks = !string.IsNullOrEmpty(exePath) && File.Exists(exePath)
            ? File.GetLastWriteTimeUtc(exePath).Ticks
            : 0L;
        string expectedStamp = $"{resStream.Length}:{exeTicks}";

        bool upToDate = Directory.Exists(wwwDir)
            && File.Exists(Path.Combine(wwwDir, "index.html"))
            && File.Exists(stampFile)
            && File.ReadAllText(stampFile) == expectedStamp;

        if (!upToDate)
        {
            string tempZip = Path.Combine(baseDataDir, "www_extract.tmp.zip");
            using (var fs = File.Create(tempZip))
            {
                resStream.CopyTo(fs);
            }

            if (Directory.Exists(wwwDir))
            {
                Directory.Delete(wwwDir, true);
            }
            Directory.CreateDirectory(wwwDir);
            ZipFile.ExtractToDirectory(tempZip, wwwDir, true);
            File.Delete(tempZip);
            File.WriteAllText(stampFile, expectedStamp);
        }

        return wwwDir;
    }

    private async Task InitializeWebViewAsync()
    {
        try
        {
            string localBase = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "DuckCatcher-Thawnnn"
            );
            Directory.CreateDirectory(localBase);

            string wwwDir = EnsureOfflineAssetsExtracted(localBase);
            string userDataDir = Path.Combine(localBase, "WebView2Data");

            var envOptions = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
            var env = await CoreWebView2Environment.CreateAsync(null, userDataDir, envOptions);
            await webView.EnsureCoreWebView2Async(env);

            var core = webView.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.IsPinchZoomEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.UserAgent += " DuckCatcherPC/1.0 Author-Thawnnn";

            core.SetVirtualHostNameToFolderMapping(
                "duckcatcher.local",
                wwwDir,
                CoreWebView2HostResourceAccessKind.Allow
            );

            core.PermissionRequested += (_, args) =>
            {
                if (args.PermissionKind == CoreWebView2PermissionKind.Microphone
                    && args.Uri.StartsWith("https://duckcatcher.local", StringComparison.OrdinalIgnoreCase))
                {
                    args.State = CoreWebView2PermissionState.Allow;
                }
            };

            core.NavigationStarting += (_, args) =>
            {
                if (!args.Uri.StartsWith("https://duckcatcher.local/", StringComparison.OrdinalIgnoreCase))
                {
                    args.Cancel = true;
                }
            };

            webView.Source = new Uri("https://duckcatcher.local/index.html");
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(
                "May cua ban chua cai Microsoft Edge WebView2 Runtime.\nVui long cai WebView2 Runtime tu Microsoft de choi DUCK CATCHER 3D.",
                "DUCK CATCHER - Thieu WebView2 Runtime",
                MessageBoxButtons.OK,
                MessageBoxIcon.Warning
            );
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"Loi khoi tao trinh choi 3D:\n{ex.Message}",
                "DUCK CATCHER - Thawnnn",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
        }
    }
}
