package ir.local.dayplanner;
import android.app.*;
import android.content.*;
import android.os.Bundle;
import android.util.AtomicFile;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import static java.nio.charset.StandardCharsets.UTF_8;
import org.json.JSONObject;

public class Main extends Activity {
    WebView page;
    AtomicFile store;
    static final int LIMIT=8388608;
    public void onCreate(Bundle b){
        super.onCreate(b);
        store=new AtomicFile(new File(getFilesDir(),"planner.json"));
        page=new WebView(this);
        setContentView(page);
        Usage.init(this);
        WebSettings cfg=page.getSettings();
        cfg.setAllowContentAccess(false);
        cfg.setAllowFileAccess(false);
        cfg.setBlockNetworkLoads(true);
        cfg.setJavaScriptEnabled(true);
        page.setWebChromeClient(new WebChromeClient());
        page.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
        });
        page.addJavascriptInterface(this,"Phone");
        page.loadUrl("file:///android_asset/index.html");
    }
    @JavascriptInterface public synchronized String read(){
        try{return new String(store.readFully(),UTF_8);}
        catch(FileNotFoundException e){return store.getBaseFile().exists()?"!":"";}
        catch(IOException e){return "!";}
    }
    @JavascriptInterface public synchronized boolean write(String json){ synchronized(Main.class){return storeJson(json);} }
    private boolean storeJson(String json){
        byte[] bytes=json.getBytes(UTF_8);
        if(bytes.length>LIMIT)return false;
        FileOutputStream out=null;
        try{
            out=store.startWrite();
            out.write(bytes);
            store.finishWrite(out);
            return json.equals(read());
        }catch(IOException e){store.failWrite(out);return false;}
    }
    @JavascriptInterface public void pick(boolean export){
        runOnUiThread(()->{
            Intent i=new Intent(export?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(export?"application/json":"*/*");
            if(export)i.putExtra(Intent.EXTRA_TITLE,"Planner-"+System.currentTimeMillis()+".json");
            try{startActivityForResult(i,export?1:2);}
            catch(Exception e){notice("فایل‌گزین در دسترس نیست");}
        });
    }
    void notice(String t){Toast.makeText(this,t,Toast.LENGTH_LONG).show();}
    protected void onActivityResult(int n,int result,Intent i){
        super.onActivityResult(n,result,i);
        if(result!=RESULT_OK||i==null)return;
        try{
            if(n==1){
                String data=read();
                if(!data.startsWith("{"))throw new IOException();
                try(OutputStream out=getContentResolver().openOutputStream(i.getData(),"wt")){
                    out.write(data.getBytes(UTF_8));
                }
                notice("فایل پشتیبان ذخیره شد");
            }else{
                ByteArrayOutputStream buf=new ByteArrayOutputStream();
                try(InputStream in=getContentResolver().openInputStream(i.getData())){
                    byte[] block=new byte[8192];
                    int count;
                    while((count=in.read(block))!=-1){
                        if(buf.size()+count>LIMIT)throw new IOException();
                        buf.write(block,0,count);
                    }
                }
                String json=UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(buf.toByteArray())).toString();
                page.evaluateJavascript("restore("+JSONObject.quote(json)+")",null);
            }
        }catch(Exception e){notice("خطا در خواندن یا نوشتن فایل (حداکثر ۸ مگابایت)");}
    }
    protected void onResume(){super.onResume();Cloud.queue.execute(()->Cloud.daily(getApplicationContext()));Usage.resume(this);}
    protected void onPause(){Usage.pause();super.onPause();}
    @JavascriptInterface public String account(){return Cloud.status(this);}
    @JavascriptInterface public void cloud(String action,String name,String args){
        Cloud.queue.execute(()->{
            String result=Cloud.request(getApplicationContext(),action,name,args);
            runOnUiThread(()->{
                if(!isDestroyed())page.evaluateJavascript("cloudResult("+JSONObject.quote(action)+","+JSONObject.quote(result)+")",null);
            });
        });
    }
    public void onBackPressed(){
        page.evaluateJavascript("window.dismiss && dismiss()",r->{if(!"true".equals(r))moveTaskToBack(true);});
    }
}
