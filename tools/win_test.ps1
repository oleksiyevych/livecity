# Запускає програму на справжній Windows, чекає першого кадру за журналом і робить знімки екрана
param([string]$Exe, [string]$Out = 'shots', [switch]$Update, [string]$Want = '')
$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.Drawing, System.Windows.Forms; New-Item -ItemType Directory -Force $Out | Out-Null
$log = "$env:LOCALAPPDATA\LiveCity\log.txt"; $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--enable-unsafe-swiftshader --ignore-gpu-blocklist'
$k = 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
if (Test-Path "HKLM:\$k") { "WebView2 $((Get-ItemProperty "HKLM:\$k").pv)" } else { 'WebView2 ставлю'; Invoke-WebRequest 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile wv.exe; Start-Process .\wv.exe '/silent /install' -Wait }
function Shot($n) { $b = [Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object Drawing.Bitmap $b.Width, $b.Height; $g = [Drawing.Graphics]::FromImage($i); $g.CopyFromScreen($b.Left, $b.Top, 0, 0, $i.Size); $i.Save("$PWD\$Out\$n.png"); $c = @{}; for ($x = 5; $x -lt $i.Width; $x += 17) { for ($y = 5; $y -lt $i.Height; $y += 17) { $c[$i.GetPixel($x, $y).ToArgb()] = 1 } }; $t = New-Object Drawing.Bitmap $i, 800, ([int](800 * $i.Height / $i.Width)); $ms = New-Object IO.MemoryStream; $t.Save($ms, [Drawing.Imaging.ImageFormat]::Jpeg); Write-Host "IMG $n $([Convert]::ToBase64String($ms.ToArray()))"; "${n}: $($b.Width)x$($b.Height), кольорів $($c.Count)" | Write-Host; return $c.Count }
function Alive($sec, $text) { for ($i = 0; $i -lt $sec; $i++) { if ((Test-Path $log) -and (Select-String -Path $log -SimpleMatch $text -Quiet -Encoding UTF8)) { return $true }; Start-Sleep 1 }; return $false }
# Мишка й клавіатура по робочому столу: житель у списку внизу → поле → текст
Add-Type 'using System; using System.Runtime.InteropServices; public class M { [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, int d, IntPtr e); }'
function Click($x, $y) { [M]::SetCursorPos($x - 4, $y) | Out-Null; Start-Sleep -Milliseconds 500; [M]::SetCursorPos($x, $y) | Out-Null; Start-Sleep -Milliseconds 700; [M]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 120; [M]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero); Start-Sleep 3 }
function Desk { Get-Process | Where-Object { $_.MainWindowTitle -like 'System Prop*' } | Stop-Process -Force -ErrorAction SilentlyContinue; [Windows.Forms.SendKeys]::SendWait('{ESC}'); (New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 2; Click 36 36; Click 250 575; [M]::mouse_event(0x800, 0, 0, 120, [IntPtr]::Zero); Start-Sleep 2; Click 224 671; Shot 'card' | Out-Null; Click 760 262; [Windows.Forms.SendKeys]::SendWait('Hello{!}'); Start-Sleep 2; Shot 'typed' | Out-Null; [Windows.Forms.SendKeys]::SendWait('{ENTER}'); Start-Sleep 4
  # завдання з файлами: лише план, нічого не розкладати
  Click 524 34; Click 850 130; Set-Clipboard 'посортуй файли на столі'; [Windows.Forms.SendKeys]::SendWait('^v'); Start-Sleep 2; [Windows.Forms.SendKeys]::SendWait('{ENTER}'); Start-Sleep 25; Shot 'task' | Out-Null; [M]::SetCursorPos(200, 640) | Out-Null; Start-Sleep 1; [M]::mouse_event(8, 0, 0, 0, [IntPtr]::Zero); [M]::mouse_event(16, 0, 0, 0, [IntPtr]::Zero); Start-Sleep 2; Shot 'right' | Out-Null
  foreach ($q in 'мишка на столі: down', 'мишка на столі: wheel', 'мишка на столі: right', 'файли: у плані 2', 'у фокусі true') { if (-not (Select-String -Path $log -SimpleMatch $q -Quiet -Encoding UTF8)) { $script:bad += "стіл: немає «$q»" } } }
function Stop-City { Get-Process | Where-Object { $_.Path -and $_.Name -like 'LiveCity*' } | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep 3 }
$bad = @()
if ($Update) { Remove-Item Env:LIVECITY_NOUPDATE -ErrorAction SilentlyContinue; Start-Process $Exe '--wall'; if (-not (Alive 240 "місто малюється, версія $Want")) { $bad += "не оновилася до $Want" }; Get-Content $log -Encoding UTF8 }
else {
  $env:LIVECITY_NOUPDATE = '1'
  foreach ($m in 'full', 'wall') {
    Remove-Item $log -ErrorAction SilentlyContinue; if ($m -eq 'wall') { $d = [Environment]::GetFolderPath('Desktop'); Get-ChildItem $d -File | Where-Object Extension -ne '.lnk' | Remove-Item -Force; 'a' | Set-Content "$d\test.png"; 'b' | Set-Content "$d\test.zip"; (New-Object -ComObject Shell.Application).MinimizeAll(); Start-Sleep 2; Shot 'desk' | Out-Null; Start-Process $Exe '--wall' } else { Start-Process $Exe }
    if (-not (Alive 180 'місто малюється')) { $bad += "$m`: немає кадрів" }; Start-Sleep 45; if ($m -eq 'wall') { Desk }; if ((Shot $m) -lt 150) { $bad += "$m`: на екрані порожньо" }; "--- $m"; Get-Content $log -Encoding UTF8; Stop-City
  }
}
if ($bad) { $bad | ForEach-Object { Write-Host "ПОМИЛКА $_" }; exit 1 }
