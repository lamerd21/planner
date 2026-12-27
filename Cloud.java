package ir.local.dayplanner;
import android.app.job.*;
import android.content.*;
import android.util.AtomicFile;
import java.io.*;
import java.util.concurrent.*;
import java.net.URI;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;
import static java.nio.charset.StandardCharsets.UTF_8;

public class Cloud extends JobService {
    static final ExecutorService queue=Executors.newSingleThreadExecutor();
    static final int ID=811;
    static SharedPreferences prefs(Context c){return c.getSharedPreferences("cloud",MODE_PRIVATE);}
    static String get(Context c,String key){return prefs(c).getString(key,"");}
    static void schedule(Context c){
        JobScheduler js=c.getSystemService(JobScheduler.class);
        if(js.getPendingJob(ID)==null)js.schedule(new JobInfo.Builder(ID,new ComponentName(c,Cloud.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true)
            .setPeriodic(3*3600000L).build());
    }
    public boolean onStartJob(JobParameters p){
        queue.execute(()->{daily(this);jobFinished(p,false);});
        return true;
    }
    public boolean onStopJob(JobParameters p){return true;}
    static String status(Context c){
        return get(c,"name")+"|"+get(c,"last")+"|"+get(c,"error")+"|"+get(c,"auto");
    }
    static void daily(Context c){
        if(!"yes".equals(get(c,"auto"))||get(c,"name").isEmpty())return;
        java.text.SimpleDateFormat fmt=new java.text.SimpleDateFormat("yyyy-MM-dd",java.util.Locale.US);
        fmt.setTimeZone(java.util.TimeZone.getTimeZone("Asia/Tehran"));
        if(fmt.format(new java.util.Date()).equals(get(c,"last")))return;
        request(c,"backup","","");
    }
    static String request(Context c,String action,String name,String args){
        HttpsURLConnection conn=null;
        try{
            boolean auth=action.matches("login|register|reset");
            String payload="{}";
            if(auth){
                if(!name.matches("[a-z0-9_]{3,32}")||!get(c,"name").isEmpty())return "422";
                payload=args;
            }else{
                name=get(c,"name");
                if(name.isEmpty())return "401";
                if(action.equals("restore")){
                    if(!args.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))return "422";
                    action+="&day="+args;
                }else if(action.equals("backup")){
                    synchronized(Main.class){
                        payload=new String(new AtomicFile(new File(c.getFilesDir(),"planner.json")).readFully(),UTF_8);
                    }
                    if(new JSONObject(payload).getInt("version")!=1)return "422";
                }else if(!action.matches("logout|list"))return "422";
            }
            conn=(HttpsURLConnection)new URI(Endpoint.URL).resolve("cloud.php?action="+action).toURL().openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setRequestMethod("POST");conn.setDoOutput(true);
            conn.setConnectTimeout(10000);conn.setReadTimeout(30000);
            conn.setRequestProperty("Content-Type","application/json");
            conn.setRequestProperty("X-Planner-User",name);
            if(!auth)conn.setRequestProperty("X-Planner-Token",get(c,"token"));
            byte[] raw=payload.getBytes(UTF_8);
            conn.setFixedLengthStreamingMode(raw.length);
            try(OutputStream out=conn.getOutputStream()){out.write(raw);}
            int code=conn.getResponseCode();
            if(code==401&&!auth){
                prefs(c).edit().clear().apply();
                return "401";
            }
            if(code!=200)return String.valueOf(code);
            ByteArrayOutputStream buf=new ByteArrayOutputStream();
            try(InputStream in=conn.getInputStream()){
                byte[] block=new byte[8192];int n;
                while((n=in.read(block))!=-1){
                    if(buf.size()+n>Main.LIMIT)return "413";
                    buf.write(block,0,n);
                }
            }
            String body=new String(buf.toByteArray(),UTF_8);
            if(auth){
                String token=new JSONObject(body).getString("token");
                if(!token.matches("[0-9a-f]{64}"))return "500";
                prefs(c).edit().clear().putString("name",name).putString("token",token).apply();
                return "ok";
            }
            if(action.equals("logout")){
                prefs(c).edit().clear().apply();
                c.getSystemService(JobScheduler.class).cancel(ID);
                return "ok";
            }
            if(action.equals("backup")){
                String day=new JSONObject(body).getString("day");
                prefs(c).edit().putString("last",day).putString("error","").putString("auto","yes")
                    .putLong("time",System.currentTimeMillis()).apply();
                schedule(c);
                return "ok";
            }
            return body;
        }catch(Exception e){
            if(action.equals("backup"))prefs(c).edit().putString("error","offline").apply();
            return "offline";
        }finally{if(conn!=null)conn.disconnect();}
    }
}
