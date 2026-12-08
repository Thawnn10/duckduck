param(
  [string]$SourcePath = "C:/Users/Admin/.gemini/antigravity/brain/67daa0ee-6434-422f-90c8-0fd9c15ea23f/.user_uploaded/media_1796652541595_6317d66f.jpg",
  [string]$RepoRoot = "D:\code\duckduck"
)

Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $SourcePath)) {
  throw "Source brand logo not found: $SourcePath"
}

$src = [System.Drawing.Bitmap]::FromFile($SourcePath)
$clean = New-Object System.Drawing.Bitmap($src.Width, $src.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($clean)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, 0, 0, $src.Width, $src.Height)

# Cleanly cover the bottom-right corner sparkle using surrounding background tone
$sampleX = [Math]::Max(0, $src.Width - 95)
$sampleY = [Math]::Max(0, $src.Height - 24)
$bgCol = $src.GetPixel($sampleX, $sampleY)
$brush = New-Object System.Drawing.SolidBrush($bgCol)
$patchW = [int]([Math]::Ceiling($src.Width * 0.14))
$patchH = [int]([Math]::Ceiling($src.Height * 0.14))
$g.FillRectangle($brush, $src.Width - $patchW, $src.Height - $patchH, $patchW, $patchH)
$brush.Dispose()
$g.Dispose()
$src.Dispose()

function Save-ResizedPng([System.Drawing.Bitmap]$bmp, [string]$outPath, [int]$size, [switch]$RoundClip) {
  $dir = Split-Path -Parent $outPath
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
  $dst = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $dg = [System.Drawing.Graphics]::FromImage($dst)
  $dg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $dg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  if ($RoundClip) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $rad = [int]($size * 0.22)
    $d = $rad * 2
    $path.AddArc(0, 0, $d, $d, 180, 90)
    $path.AddArc($size - $d, 0, $d, $d, 270, 90)
    $path.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
    $path.AddArc(0, $size - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    $dg.SetClip($path)
    $path.Dispose()
  }
  $dg.DrawImage($bmp, 0, 0, $size, $size)
  $dg.Dispose()
  $dst.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $dst.Dispose()
}

$brandPng = Join-Path $RepoRoot "public\assets\ui\brand-logo-duck.png"
$faviconPng = Join-Path $RepoRoot "public\favicon.png"
$androidBrand = Join-Path $RepoRoot "android\app\src\main\res\drawable-nodpi\ic_launcher_brand.png"
$androidXhdpi = Join-Path $RepoRoot "android\app\src\main\res\mipmap-xhdpi\ic_launcher.png"
$androidXxhdpi = Join-Path $RepoRoot "android\app\src\main\res\mipmap-xxhdpi\ic_launcher.png"

Save-ResizedPng -bmp $clean -outPath $brandPng -size 512 -RoundClip
Save-ResizedPng -bmp $clean -outPath $faviconPng -size 64 -RoundClip
Save-ResizedPng -bmp $clean -outPath $androidBrand -size 512
Save-ResizedPng -bmp $clean -outPath $androidXhdpi -size 96 -RoundClip
Save-ResizedPng -bmp $clean -outPath $androidXxhdpi -size 144 -RoundClip

# Build 256x256 PNG-in-ICO for Windows desktop\app.ico
$icoTmpPng = Join-Path $RepoRoot "desktop\app_256.tmp.png"
Save-ResizedPng -bmp $clean -outPath $icoTmpPng -size 256 -RoundClip
$pngBytes = [System.IO.File]::ReadAllBytes($icoTmpPng)
Remove-Item $icoTmpPng -Force

$icoPath = Join-Path $RepoRoot "desktop\app.ico"
$ms = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter($ms)
$bw.Write([uint16]0)   # reserved
$bw.Write([uint16]1)   # ICO
$bw.Write([uint16]1)   # 1 image
$bw.Write([byte]0)     # 256px
$bw.Write([byte]0)     # 256px
$bw.Write([byte]0)     # palette
$bw.Write([byte]0)     # reserved
$bw.Write([uint16]1)   # planes
$bw.Write([uint16]32)  # bpp
$bw.Write([uint32]$pngBytes.Length)
$bw.Write([uint32]22)  # offset
$bw.Write($pngBytes)
$bw.Flush()
[System.IO.File]::WriteAllBytes($icoPath, $ms.ToArray())
$bw.Dispose()
$ms.Dispose()
$clean.Dispose()

Write-Output "Brand logo assets generated: $brandPng, $faviconPng, $icoPath, $androidBrand"
