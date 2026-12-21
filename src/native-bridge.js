import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const isNative = Capacitor.isNativePlatform();
const platform = Capacitor.getPlatform();

async function haptic(kind) {
  if (!isNative) return;
  try {
    if (kind === 'ok') {
      await Haptics.notification({ type: NotificationType.Success });
    } else if (kind === 'err') {
      await Haptics.notification({ type: NotificationType.Error });
    } else {
      await Haptics.impact({ style: ImpactStyle.Light });
    }
  } catch (e) {}
}

async function setTheme(bgColor, isDark) {
  if (!isNative) return;
  try {
    // In @capacitor/status-bar: Style.Dark = light text on dark background; Style.Light = dark text on light background.
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
  } catch (e) {}
  if (platform === 'android' && bgColor) {
    try {
      await StatusBar.setBackgroundColor({ color: bgColor });
    } catch (e) {}
  }
}

async function exportBackup(jsonText, filename = 'my-vdvoem-backup.json') {
  if (!isNative) return false;
  try {
    const res = await Filesystem.writeFile({
      path: filename,
      data: jsonText,
      directory: Directory.Cache,
      encoding: Encoding.UTF8
    });
    await Share.share({
      title: filename,
      url: res.uri,
      dialogTitle: filename
    });
    return true;
  } catch (e) {
    return false;
  }
}

function onBack(handler) {
  if (!isNative || typeof handler !== 'function') return;
  try {
    App.addListener('backButton', ({ canGoBack }) => {
      handler(canGoBack, () => App.exitApp());
    });
  } catch (e) {}
}

function onPairUrl(handler) {
  if (!isNative || typeof handler !== 'function') return;
  try {
    App.addListener('appUrlOpen', ({ url }) => {
      if (url) handler(url);
    });
    App.getLaunchUrl()
      .then((res) => {
        if (res && res.url) handler(res.url);
      })
      .catch(() => {});
  } catch (e) {}
}

async function hideSplash() {
  if (!isNative) return;
  try {
    await SplashScreen.hide();
  } catch (e) {}
}

window.DUOZY_NATIVE = {
  isNative,
  platform,
  haptic,
  setTheme,
  exportBackup,
  onBack,
  onPairUrl,
  hideSplash
};
