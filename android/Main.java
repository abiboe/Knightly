package app.knightly.av.review;
import android.app.Activity;
import android.webkit.*;
import android.content.Intent;
import android.net.Uri;
import java.io.*;
public class Main extends Activity {
 WebView screen;
 NativeEngine bridge;
 public void onBackPressed(){
  screen.evaluateJavascript(
   "(()=>{const dialog=document.querySelector('dialog[open]');"+
   "if(dialog){dialog.close();return true}"+
   "if(document.body.classList.contains('review')){document.getElementById('open').click();return true}return false})()",
   new ValueCallback<String>(){public void onReceiveValue(String v){if(!"true".equals(v))finish();}});
 }
 ValueCallback<Uri[]> picker;
 private String backup;
 void saveBackup(String json){
  backup=json;
  try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
    .setType("application/json").putExtra(Intent.EXTRA_TITLE,"Knightly-backup.json"),2);}
  catch(Exception ex){backup=null;backupStatus(false);}
 }
 void backupStatus(boolean ok){
  android.widget.Toast.makeText(this,ok?"Backup saved":"Could not save backup",android.widget.Toast.LENGTH_SHORT).show();
 }
 final String base="https://appassets.androidplatform.net/";
 public void onCreate(android.os.Bundle b){
 super.onCreate(b);
 final boolean thermal=getPackageName().endsWith(".debug") && getIntent().getBooleanExtra("thermal",false);
 final String page=thermal?"thermal.html":"index.html";
 WebView w=new WebView(this); screen=w; android.widget.FrameLayout root=new android.widget.FrameLayout(this);root.setFitsSystemWindows(true);root.addView(w);setContentView(root);
 w.getSettings().setJavaScriptEnabled(true); w.getSettings().setDomStorageEnabled(true);
 // Identify the app consistently to the public games API across WebView versions.
 w.getSettings().setUserAgentString("Knightly/2.0 (Android game review)");
 bridge=new NativeEngine(w,thermal);
 w.addJavascriptInterface(bridge,"KnightlyNative");
 w.getSettings().setAllowFileAccess(false);
 w.getSettings().setAllowContentAccess(false);
 w.setWebViewClient(new WebViewClient(){
 public boolean shouldOverrideUrlLoading(WebView view,String url){
 if(url.startsWith(base+page))return false;
 if(url.startsWith("https://"))try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}catch(Exception ignored){}
 return true;
 }
 public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
 String url=req.getUrl().toString();
 if(url.startsWith("https://api.chess.com/pub/")&&!req.isForMainFrame())return null;
 if(url.startsWith("https://images.chesscomfiles.com/uploads/v1/user/") && !req.isForMainFrame())return null;
 String f=req.getUrl().getLastPathSegment();
 if(url.startsWith(base)&&f!=null&&f.matches("[a-zA-Z0-9._-]+")&&(!req.isForMainFrame()||f.equals(page))){
 String t=f.endsWith(".css")?"text/css":f.endsWith(".js")?"application/javascript":f.endsWith(".wasm")?"application/wasm":f.endsWith(".html")?"text/html":f.endsWith(".svg")?"image/svg+xml":f.endsWith(".png")?"image/png":f.endsWith(".webmanifest")?"application/manifest+json":"text/plain";
 try{return new WebResourceResponse(t,t.startsWith("image/png")||t.endsWith("wasm")?null:"UTF-8",getAssets().open(f));}catch(IOException ignored){}
 }
 return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
 }
 });
 w.setWebChromeClient(new WebChromeClient(){
 public boolean onConsoleMessage(ConsoleMessage msg){
  if(thermal && msg.message().matches("Bench (done|stop|failed|game)( [0-9]+){0,5}")){
   android.util.Log.i("KnightlyBench",msg.message());
   return true;
  }
  if(getPackageName().endsWith(".debug") && msg.message().matches("KnightlyTiming [012]( [0-9]+[.][0-9]){3}|KnightlyMotion [0-9]+ [0-9]+|KnightlyReview (visible|hidden) (running|done|failed)")){
   android.util.Log.d("KnightlyTiming",msg.message());
   return true;
  }
  return super.onConsoleMessage(msg);
 }
 public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams p){
 if(picker!=null)picker.onReceiveValue(null);picker=cb;
 try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),1);}catch(Exception e){picker.onReceiveValue(null);picker=null;}return true;
 }
 });
 boolean measure=getPackageName().endsWith(".debug") && getIntent().getBooleanExtra("measure",false);
 w.loadUrl(base+page+(measure?"#measure":""));
 }
 protected void onResume(){super.onResume();bridge.foreground(true);}
 protected void onPause(){bridge.foreground(false);super.onPause();}
 protected void onDestroy(){
  bridge.close();screen.removeJavascriptInterface("KnightlyNative");screen.destroy();super.onDestroy();
 }
 protected void onActivityResult(int request,int result,Intent data){
 super.onActivityResult(request,result,data);
 if(request==2){
  final String json=backup;backup=null;
  if(result!=RESULT_OK||data==null||data.getData()==null)return;
  final Uri uri=data.getData();
  if(json==null||!"content".equals(uri.getScheme())){backupStatus(false);return;}
  new Thread(()->{
   try(OutputStream output=getContentResolver().openOutputStream(uri)){
    output.write(json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
   }catch(Exception ex){runOnUiThread(()->backupStatus(false));return;}
   runOnUiThread(()->backupStatus(true));
  }).start();
  return;
 }
 if(request==1&&picker!=null){Uri u=result==RESULT_OK&&data!=null?data.getData():null;picker.onReceiveValue(u!=null&&"content".equals(u.getScheme())?new Uri[]{u}:null);picker=null;}
 }
}
