package app.knightly.av.review;

public final class EnginePolicyTest {
 public static void main(String[] args){
  int checked=0;
  for(int flags=0;flags<16;flags++){
   boolean visible=(flags&1)!=0, charging=(flags&2)!=0, saver=(flags&4)!=0, hot=(flags&8)!=0;
   for(int percent:new int[]{Integer.MIN_VALUE,-1,0,19,20,21,99,100,101}){
    int expected=(flags>=1&&flags<=3&&percent>20&&percent<=100)?2:1;
    if(EnginePolicy.threads(visible,charging,percent,saver,hot)!=expected)
     throw new AssertionError("flags="+flags+" battery="+percent);
    checked++;
   }
  }
  System.out.println("Passed "+checked+" power and thermal combinations");
 }
}
