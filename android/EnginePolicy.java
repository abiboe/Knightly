package app.knightly.av.review;

// Keep policy independent of the Android framework for boundary tests.
final class EnginePolicy {
 static int threads(boolean foreground, boolean charging, int percent, boolean saver, boolean hot) {
  if (hot || saver || percent < 0 || percent > 100 || percent <= 20) return 1;
  return foreground || charging ? 2 : 1;
 }
}
