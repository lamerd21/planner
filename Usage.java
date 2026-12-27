package ir.local.dayplanner;
import android.app.*;
import android.content.*;
import android.os.Handler;

import javax.net.ssl.HttpsURLConnection;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Locale;
import java.util.TimeZone;
import static java.nio.charset.StandardCharsets.UTF_8;

final class Usage {
    static final Handler handler=new Handler(android.os.Looper.getMainLooper());
    static SharedPreferences prefs;
    static boolean visible;
    static final Runnable check=new Runnable(){
        public void run(){
            if(!visible||Endpoint.URL.isEmpty()||!prefs.getBoolean("shown",false))return;
            long now=System.currentTimeMillis();
            if(now-prefs.getLong("attempt",0)>=86400000L){
                SimpleDateFormat fmt=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'",Locale.US);
                fmt.setTimeZone(TimeZone.getTimeZone("UTC"));
                String stamp=fmt.format(new java.util.Date(now));
                prefs.edit().putLong("attempt",now).apply();
                new Thread(()->send(stamp)).start();
            }
            handler.postDelayed(this,3600000);
        }
    };
    static void init(Activity a){
        prefs=a.getSharedPreferences("usage",Context.MODE_PRIVATE);
        if(Endpoint.URL.isEmpty()||prefs.getBoolean("shown",false))return;
        new AlertDialog.Builder(a).setTitle("گزارش فعالیت").setCancelable(false)
          .setMessage("در زمان استفاده، حداکثر هر ۲۴ ساعت یک بار، فقط تاریخ و ساعت فعالیت به این نشانی ارسال می‌شود. سرور آدرس IP و زمان اتصال را می‌بیند. محتوای برنامه ارسال نمی‌شود. گزارش در برنامه قابل غیرفعال‌سازی نیست.\n"+Endpoint.URL)
          .setPositiveButton("متوجه شدم",(d,w)->{
              prefs.edit().putBoolean("shown",true).apply();
              check.run();
          }).setNegativeButton("خروج",(d,w)->a.finish()).show();
    }
    static void resume(Activity a){visible=true;handler.removeCallbacks(check);check.run();}
    static void pause(){visible=false;handler.removeCallbacks(check);}
    static void send(String stamp){
        HttpsURLConnection c=null;
        try{
            c=(HttpsURLConnection)new java.net.URI(Endpoint.URL).toURL().openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(6000);c.setReadTimeout(6000);
            c.setRequestMethod("POST");c.setDoOutput(true);
            c.setRequestProperty("Content-Type","application/json");
            c.setRequestProperty("User-Agent","Planner");
            try(OutputStream out=c.getOutputStream()){
                out.write(("{\"last_active\":\""+stamp+"\"}").getBytes(UTF_8));
            }
            c.getResponseCode();
        }catch(Exception ignored){/* Never interrupt offline use. */}
        finally{if(c!=null)c.disconnect();}
    }
}
