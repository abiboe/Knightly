package app.knightly.av.review;

import android.content.Context;
import android.content.Intent;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;
import android.os.SystemClock;
import android.view.HapticFeedbackConstants;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.*;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.concurrent.*;
import org.json.JSONObject;

// Only local bundled scripts are allowed in Main's WebView. No path or raw
// UCI commands cross the bridge. Native work never blocks Android's UI thread.
public final class NativeEngine {
 static final ExecutorService lane=Executors.newSingleThreadExecutor();
 private static final String NET="nn-1a298aa575a0.nnue";
 private static final String SHA="1a298aa575a085434d29027978dc36867fe9c5bcea9376654b7a8eba1e52dfc2";
 private static boolean ready;
 private final Context context;
 private final WebView screen;
 private final ConcurrentHashMap<String,Boolean> searches=new ConcurrentHashMap<>();
 private volatile boolean closed;
 private final boolean benchmark;
 NativeEngine(WebView view,boolean benchmark){
  this.benchmark=benchmark;
  context=view.getContext().getApplicationContext();screen=view;
 }
 private static native String search(String directory,String fen,String moves,int ms,int depth,int elo,int multi,boolean reset,int threads);
 private static volatile NativeEngine active;
 private static long refreshAt;
 private static boolean charging, saver, hot;
 private static int percent=-1, lastThreads;
 private long lastFeedback;
 void foreground(boolean visible){
  if(visible)active=this;
  else if(active==this)active=null;
 }
 // Accessed exclusively on the shared search executor, including service work.
 private static int threadCount(Context context){
  long now=SystemClock.elapsedRealtime();
  if(now>=refreshAt){
   refreshAt=now+2000;
   try{
    BatteryManager battery=context.getSystemService(BatteryManager.class);
    PowerManager power=context.getSystemService(PowerManager.class);
    percent=battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
    charging=battery.isCharging();
    saver=power.isPowerSaveMode();
    hot=Build.VERSION.SDK_INT>=29 && power.getCurrentThermalStatus()>=PowerManager.THERMAL_STATUS_MODERATE;
   }catch(RuntimeException unavailable){percent=-1;}
  }
  return EnginePolicy.threads(active!=null,charging,percent,saver,hot);
 }
 @JavascriptInterface public void haptic(boolean capture){
  if(closed||active!=this)return;
  screen.post(()->{
   long now=SystemClock.uptimeMillis();
   if(closed||active!=this||!screen.isShown()||!screen.hasWindowFocus()||now-lastFeedback<90)return;
   lastFeedback=now;
   int take=Build.VERSION.SDK_INT>=30?HapticFeedbackConstants.CONFIRM:HapticFeedbackConstants.VIRTUAL_KEY;
   screen.performHapticFeedback(capture?take:HapticFeedbackConstants.CLOCK_TICK);
  });
 }
 private static boolean dotProduct(){
  try(BufferedReader in=new BufferedReader(new FileReader("/proc/cpuinfo"))){
   String line;
   while((line=in.readLine())!=null)if(line.startsWith("Features"))return line.contains(" asimddp");
  }catch(IOException ignored){}
  return false;
 }
 private static void prepare(Context c)throws Exception{
  if(ready)return;
  String variant=dotProduct()?"dot":"neon";
  System.loadLibrary("knightly_"+variant);
  File net=new File(c.getFilesDir(),NET);
  if(net.length()!=98511183L){
   File tmp=new File(c.getFilesDir(),NET+".tmp");
   try(InputStream in=c.getAssets().open(NET);OutputStream out=new FileOutputStream(tmp)){
    byte[] block=new byte[65536];
    int n;while((n=in.read(block))>0)out.write(block,0,n);
   }
   if(!tmp.renameTo(net))throw new IOException("Cannot store network");
  }
  MessageDigest digest=MessageDigest.getInstance("SHA-256");
  try(InputStream in=new FileInputStream(net)){
   byte[] block=new byte[65536];
   int n;while((n=in.read(block))>0)digest.update(block,0,n);
  }
  StringBuilder hex=new StringBuilder();
  for(byte b:digest.digest())hex.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
  if(!SHA.equals(hex.toString()))throw new IOException("Network checksum failed");
  ready=true;
  Log.i("KnightlyEngine","Stockfish 19 arm64 "+variant+" NNUE verified");
 }
 static boolean validId(String id){return id!=null&&id.matches("[a-zA-Z0-9_-]{1,64}");}
 static boolean validFen(String fen){
  return fen!=null&&fen.length()<130&&fen.matches("[1-8pPnNbBrRqQkK/]+ [wb] [KQkq-]+ (-|[a-h][36]) [0-9]{1,4} [0-9]{1,6}");
 }
 static String run(Context c,String fen,String moves,int ms,int depth,int elo,int multi,boolean reset)throws Exception{
  prepare(c);
  int threads=threadCount(c);
  String output=search(c.getFilesDir().getAbsolutePath(),fen,moves,ms,depth,elo,multi,reset,threads);
  if(lastThreads!=threads){
   lastThreads=threads;
   Log.i("KnightlyEngine","threads="+threads);
  }
  if(output==null||!output.contains("bestmove "))throw new IOException("Native search failed");
  return output;
 }
 @JavascriptInterface public boolean analyze(String id,String fen,String moves,int ms,int depth,int elo,int multi,boolean reset){
  if(closed||!validId(id)||(!fen.isEmpty()&&!validFen(fen))||moves.length()>12000||
     !moves.matches("[a-h1-8qrbn ]*")||searches.size()>=4||searches.putIfAbsent(id,true)!=null)return false;
  lane.execute(()->{
   if(!searches.containsKey(id))return;
   String response;
   try{
    if(benchmark&&(active!=this||(Build.VERSION.SDK_INT>=29&&
       context.getSystemService(PowerManager.class).getCurrentThermalStatus()>=PowerManager.THERMAL_STATUS_SEVERE))){
     response="";
    }else response=run(context,fen,moves,ms,depth,elo,multi,reset);
   }
   catch(Exception|LinkageError ex){Log.e("KnightlyEngine","Engine unavailable",ex);response="";}
   final String result=response;
   if(searches.remove(id)!=null&&!closed)screen.post(()->{
    if(!closed)screen.evaluateJavascript("window.knightlyResult("+JSONObject.quote(id)+","+JSONObject.quote(result)+")",null);
   });
  });
  return true;
 }
 @JavascriptInterface public void cancel(String id){if(validId(id))searches.remove(id);}
 @JavascriptInterface public boolean review(String id,String fens,int speed){
  if(closed||!validId(id)||fens==null||fens.length()>145000||(speed!=75&&speed!=450))return false;
  String[] positions=fens.split("\n");
  if(positions.length==0||positions.length>1100)return false;
  for(String fen:positions)if(!validFen(fen))return false;
  return ReviewForegroundService.enqueue(context,id,positions,speed);
 }
 @JavascriptInterface public String result(String id){
  if(!validId(id))return "failed";
  return ReviewForegroundService.result(context,id);
 }
 @JavascriptInterface public void forget(String id){
  if(validId(id))ReviewForegroundService.file(context,id).delete();
 }
 @JavascriptInterface public void stopReviews(){ReviewForegroundService.cancelAll();}
 @JavascriptInterface public void shareGame(String pgn){
  if(closed||pgn==null||pgn.trim().isEmpty())return;
  screen.post(()->{
   if(closed)return;
   Main activity=(Main)screen.getContext();
   if(activity.isFinishing()||!activity.hasWindowFocus())return;
   if(pgn.length()>120000){
    android.widget.Toast.makeText(activity,"Game too large to share as text",android.widget.Toast.LENGTH_SHORT).show();
    return;
   }
   Intent send=new Intent(Intent.ACTION_SEND).setType("text/plain")
     .putExtra(Intent.EXTRA_SUBJECT,"Chess game · Knightly")
     .putExtra(Intent.EXTRA_TEXT,pgn);
   if(context.getPackageName().endsWith(".debug")&&activity.getIntent().getBooleanExtra("measure",false)){
    String text=send.getStringExtra(Intent.EXTRA_TEXT);
    boolean link=text.matches("(?is).*\\[(Link|Source) \"https://(www[.])?chess[.]com/game/(live|daily)/[0-9]+/?\"\\].*");
    Log.d("KnightlyShare","complete="+pgn.equals(text)+" link="+link+" chars="+text.length());
   }
   try{activity.startActivity(Intent.createChooser(send,"Share game"));}
   catch(android.content.ActivityNotFoundException ex){
    android.widget.Toast.makeText(activity,"No sharing app available",android.widget.Toast.LENGTH_SHORT).show();
   }
  });
 }
 @JavascriptInterface public void exportBackup(String json){
  if(json==null||json.length()>4000000||closed)return;
  screen.post(()->{if(!closed)((Main)screen.getContext()).saveBackup(json);});
 }
 void close(){foreground(false);closed=true;searches.clear();}
}
