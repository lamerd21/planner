<?php
declare(strict_types=1);
require __DIR__.'/common.php';
if(PHP_SAPI==='cli'){
    echo issueReset($argv[1]??'').PHP_EOL;
    exit;
}
if(!in_array($_SERVER['HTTPS']??'',['on','1'],true))reply(403);
header('Content-Type: text/html; charset=utf-8');
header("Content-Security-Policy: default-src 'none'; style-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
session_name('__Host-PlannerAdmin');
session_start(['use_strict_mode'=>1,'use_only_cookies'=>1,'cookie_secure'=>1,
    'cookie_httponly'=>1,'cookie_samesite'=>'Strict','cookie_path'=>'/']);
header('Cache-Control: no-store');
function h(string $s):string{return htmlspecialchars($s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
function field(string $k):string{return is_string($_POST[$k]??null)?$_POST[$k]:'';}
function redirectAdmin():never{header('Location: admin.php',true,303);exit;}
function csrf():void{echo '<input type="hidden" name="csrf" value="'.$_SESSION['csrf'].'">';}
$_SESSION['csrf']??=bin2hex(random_bytes(32));
$post=$_SERVER['REQUEST_METHOD']==='POST';
if($post&&!hash_equals($_SESSION['csrf'],field('csrf')))reply(403);
$dir=directory();
$lock=lockFile($dir.'/.admin.lock');
$hashPath=$dir.'/admin.hash';
$keyPath=$dir.'/setup.txt';
$hash=getenv('PLANNER_ADMIN_HASH')?:'';
if(!$hash&&file_exists($hashPath)){
    $hash=trim((string)file_get_contents($hashPath));
    if(!$hash)reply(500);
}
$setup=!$hash;
if($setup&&!file_exists($keyPath))putFile($keyPath,bin2hex(random_bytes(16)));
$logged=!$setup&&($_SESSION['until']??0)>time()&&
    hash_equals(hash('sha256',$hash),$_SESSION['fingerprint']??'');
$error='';
if($post){
    $action=field('action');
    if($action==='logout'){
        $_SESSION=[];session_destroy();redirectAdmin();
    }
    if($action==='reset'&&$logged){
        $name=checkName(field('name'));
        $_SESSION['notice']=[$name,issueReset($name)];
        redirectAdmin();
    }
    if($action!==($setup?'setup':'login'))reply(403);
    $pass=field('password');
    $rate=$dir.'/.rate-'.substr(hash('sha256',$_SERVER['REMOTE_ADDR']),0,24);
    $tries=is_file($rate)?json_decode(file_get_contents($rate),true):[];
    $tries=array_filter($tries,fn($t)=>$t>time()-600);
    if(count($tries)>=8){
        http_response_code(429);
        $error='تعداد تلاش زیاد است. ۱۰ دقیقه دیگر تلاش کنید.';
    }elseif($setup){
        $key=trim((string)file_get_contents($keyPath));
        if(strlen($key)!==32||!hash_equals($key,trim(field('key'))))$error='کد راه‌اندازی صحیح نیست.';
        elseif(strlen($pass)<12||strlen($pass)>72||str_contains($pass,"\0")||$pass!==field('confirm'))
            $error='رمز باید بین ۱۲ تا ۷۲ بایت باشد و با تکرار آن یکسان باشد.';
        else{
            $hash=password_hash($pass,PASSWORD_DEFAULT);
            putFile($hashPath,$hash);
            unlink($keyPath);
        }
    }elseif(!password_verify($pass,$hash))$error='رمز مدیر صحیح نیست.';
    if(!$error){
        if(is_file($rate))unlink($rate);
        session_regenerate_id(true);
        $_SESSION=['csrf'=>bin2hex(random_bytes(32)),'fingerprint'=>hash('sha256',$hash),'until'=>time()+1800];
        redirectAdmin();
    }
    if(count($tries)<8){
        $tries[]=time();
        putFile($rate,json_encode(array_values($tries)));
    }
}
fclose($lock);
if($logged){
    $_SESSION['until']=time()+1800;
    $notice=$_SESSION['notice']??null;
    unset($_SESSION['notice']);
    $rows=[];$count=0;$today=0;$total=0;
    $q=is_string($_GET['q']??null)?trim($_GET['q']):'';
    $date=(new DateTimeImmutable('now',new DateTimeZone('Asia/Tehran')))->format('Y-m-d');
    foreach(glob($dir.'/*/account.json') as $file){
        $name=basename(dirname($file));
        if(!preg_match('/^[a-z0-9_]{3,32}$/D',$name))continue;
        $files=glob(dirname($file).'/????-??-??.json');
        $last=$files?basename(end($files),'.json'):'';
        $count++;$total+=count($files);
        if($last===$date)$today++;
        if($q===''||stripos($name,$q)!==false)$rows[]=[$name,count($files),$last];
    }
    $pages=max(1,(int)ceil(count($rows)/25));
    $page=min($pages,max(1,(int)($_GET['page']??1)));
}
?>
<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>مدیریت پلنر</title><link rel="stylesheet" href="admin.css">
<body><main><header><strong dir="ltr">✓ Planner</strong>
<?php if($logged): ?><form method="post"><?php csrf() ?><button name="action" value="logout">خروج</button></form><?php endif ?>
</header>
<?php if(!$logged): ?>
<section class="login">
<h1><?= $setup?'راه‌اندازی حساب مدیر':'ورود مدیر' ?></h1>
<?php if($error): ?><p role="alert"><?= h($error) ?></p><?php endif ?>
<form method="post"><?php csrf() ?>
<?php if($setup): ?>
<p>در File Manager فایل <bdi>setup.txt</bdi> را در پوشهٔ خصوصی حساب‌ها باز کنید و کد داخل آن را وارد کنید. مسیر پیش‌فرض یک سطح بالاتر از پوشهٔ سایت است.</p>
<code>planner-private/accounts/setup.txt</code>
<label>کد راه‌اندازی<input name="key" dir="ltr" autocomplete="off" required></label>
<?php endif ?>
<label><?= $setup?'رمز جدید مدیر (حداقل ۱۲ نویسه)':'رمز مدیر' ?><input name="password" dir="ltr" type="password" autocomplete="<?= $setup?'new':'current' ?>-password" required <?= $setup?'minlength="12"':'' ?>></label>
<?php if($setup): ?><label>تکرار رمز<input dir="ltr" type="password" name="confirm" autocomplete="new-password" required></label><?php endif ?>
<button name="action" value="<?= $setup?'setup':'login' ?>"><?= $setup?'ساخت حساب و ورود':'ورود به داشبورد' ?></button></form></section>
<?php else: ?>
<h1>داشبورد مدیریت</h1>
<div class="stats"><?php foreach(['کاربران'=>$count,'بکاپ امروز'=>$today,'کل نسخه‌ها'=>$total] as $title=>$n): ?>
<div><?= $title ?><strong><?= $n ?></strong></div><?php endforeach ?></div>
<?php if($notice): ?><section role="status">کد یک‌بارمصرف <?= h($notice[0]) ?> · اعتبار ۳۰ دقیقه
<code><?= h($notice[1]) ?></code>این کد فقط همین بار نمایش داده می‌شود.</section><?php endif ?>
<section><h2>حساب‌های کاربری</h2>
<form class="search"><input aria-label="نام کاربری" name="q" placeholder="جستجوی نام کاربری" value="<?= h($q) ?>"><button>جستجو</button></form>
<p>فقط بعد از احراز هویت صاحب حساب کد بازیابی صادر کنید. صدور کد جدید، کد قبلی را باطل می‌کند.</p>
<?php if(!$rows): ?><p>حسابی پیدا نشد.</p><?php endif ?>
<?php foreach(array_slice($rows,($page-1)*25,25) as [$user,$num,$last]): ?>
<article><div><bdi><?= h($user) ?></bdi><small><?= $num ?> نسخه · <?= $last?'آخرین بکاپ <bdi>'.h($last).'</bdi>':'بدون بکاپ' ?></small></div>
<form method="post" action="admin.php"><?php csrf() ?><input type="hidden" name="name" value="<?= h($user) ?>">
<button name="action" value="reset">صدور کد بازیابی</button></form></article>
<?php endforeach ?>
<nav><?php foreach([-1=>'قبلی',1=>'بعدی'] as $step=>$text)if($page+$step>=1&&$page+$step<=$pages): ?>
<a href="?q=<?= urlencode($q) ?>&amp;page=<?= $page+$step ?>"><?= $text ?></a><?php endif ?></nav>
</section><?php endif ?></main></body></html>
