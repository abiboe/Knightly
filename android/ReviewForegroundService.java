package app.knightly.av.review;

import android.app.*;
import android.content.*;
import android.os.*;
import android.util.Log;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.LinkedHashMap;
import java.util.regex.*;
import org.json.JSONArray;

// Only the Review button may submit work. The Android queue runs independently
// of JavaScript timers. A completed batch survives Activity recreation.
public final class ReviewForegroundService extends Service {
 private static final String CHANNEL="game-reviews";
 private static final int NOTIFICATION=201;
 private static final Pattern SCORE=Pattern.compile(" score (cp|mate) (-?[0-9]+)");
 private static final LinkedHashMap<String,Job> queue=new LinkedHashMap<>();
 private static final Handler main=new Handler(Looper.getMainLooper());
 private static ReviewForegroundService instance;
 private static final class Job {
  final String id;
  final String[] positions;
  final int speed;
  final JSONArray values=new JSONArray();
  volatile int done;
  volatile boolean stopped;
  Job(String id,String[] positions,int speed){this.id=id;this.positions=positions;this.speed=speed;}
 }
 private Job active;
 private int lastStart;
 static File file(Context c,String id){return new File(c.getFilesDir(),"review-"+id+".json");}
 static synchronized boolean enqueue(Context c,String id,String[] positions,int speed){
  if(queue.containsKey(id)||queue.size()>=24)return false;
  queue.put(id,new Job(id,positions,speed));
  try{c.startForegroundService(new Intent(c,ReviewForegroundService.class));return true;}
  catch(RuntimeException e){queue.remove(id);Log.w("KnightlyReview","Start refused",e);return false;}
 }
 static synchronized String result(Context c,String id){
  Job j=queue.get(id);
  if(j!=null)return (j==queue.values().iterator().next()?"running:":"queued:")+j.done;
  try{return new String(Files.readAllBytes(file(c,id).toPath()),StandardCharsets.UTF_8);}
  catch(IOException ex){return "failed";}
 }
 static void cancelAll(){
  main.post(()->{
   synchronized(ReviewForegroundService.class){
    for(Job job:queue.values())job.stopped=true;
    queue.clear();
    if(instance!=null){instance.active=null;instance.shutdown();}
   }
  });
 }
 @Override public IBinder onBind(Intent i){return null;}
 @Override public void onCreate(){
  super.onCreate();instance=this;
  getSystemService(NotificationManager.class).createNotificationChannel(
    new NotificationChannel(CHANNEL,"Game reviews",NotificationManager.IMPORTANCE_LOW));
 }
 private Notification notification(Job j){
  PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,ReviewForegroundService.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
  PendingIntent open=PendingIntent.getActivity(this,2,new Intent(this,Main.class)
    .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP),PendingIntent.FLAG_IMMUTABLE);
  return new Notification.Builder(this,CHANNEL)
    .setSmallIcon(getResources().getIdentifier("review_status","drawable",getPackageName()))
    .setContentTitle("Knightly · Stockfish 19")
    .setContentText("Reviewing position "+Math.min(j.done+1,j.positions.length)+" of "+j.positions.length)
    .setProgress(j.positions.length,j.done,false).setOnlyAlertOnce(true)
    .setContentIntent(open).setOngoing(true)
    .addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel,"Stop reviews",stop).build()).build();
 }
 @Override public int onStartCommand(Intent intent,int flags,int startId){
  lastStart=startId;
  if(intent!=null&&"stop".equals(intent.getAction()))cancelAll();
  else pump();
  return START_NOT_STICKY;
 }
 private void shutdown(){stopForeground(STOP_FOREGROUND_REMOVE);stopSelf(lastStart);}
 private void pump(){
  if(active!=null)return;
  synchronized(ReviewForegroundService.class){
   if(queue.isEmpty()){shutdown();return;}
   active=queue.values().iterator().next();
  }
  startForeground(NOTIFICATION,notification(active));
  Log.i("KnightlyReview","Native review started");
  step(active);
 }
 private void step(Job j){
  NativeEngine.lane.execute(()->{
   if(j.stopped)return;
   try{
    String fen=j.positions[j.done];
    String output=NativeEngine.run(this,fen,"",j.speed,0,0,1,j.done==0);
    Matcher scores=SCORE.matcher(output);
    String type="";int n=0;
    while(scores.find()){type=scores.group(1);n=Integer.parseInt(scores.group(2));}
    String move=output.substring(output.lastIndexOf("bestmove ")+9).trim();
    if(type.isEmpty()&&!move.equals("(none)"))throw new IOException("Missing score");
    j.values.put(new JSONArray().put(move).put(type).put(n));
    if(++j.done==j.positions.length&&!j.stopped){
     File target=file(this,j.id);
     File tmp=new File(target.getPath()+".tmp");
     Files.write(tmp.toPath(),j.values.toString().getBytes(StandardCharsets.UTF_8));
     if(!tmp.renameTo(target))throw new IOException("Cannot save results");
    }
    main.post(()->advance(j,false));
   }catch(Exception|LinkageError ex){
    Log.e("KnightlyReview","Review stopped",ex);
    main.post(()->advance(j,true));
   }
  });
 }
 private void advance(Job j,boolean failed){
  if(active!=j||j.stopped)return;
  if(failed||j.done==j.positions.length){
   synchronized(ReviewForegroundService.class){queue.remove(j.id);}
   Log.i("KnightlyReview",failed?"Native review failed":"Native review complete");
   active=null;pump();return;
  }
  if(j.done%Math.max(1,1000/j.speed)==0)getSystemService(NotificationManager.class).notify(NOTIFICATION,notification(j));
  step(j);
 }
 @Override public void onDestroy(){
  if(instance==this)instance=null;
  if(active!=null)active.stopped=true;
  super.onDestroy();
 }
}
