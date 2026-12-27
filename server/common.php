<?php
declare(strict_types=1);
umask(0077);
ini_set('display_errors','0');
header('Cache-Control: no-store');
header('Content-Type: application/json; charset=utf-8');
function reply(int $status, array $body=[]): never {
    http_response_code($status);
    echo json_encode($body,JSON_THROW_ON_ERROR);
    exit;
}
function checkName(mixed $name): string {
    if(!is_string($name)||!preg_match('/^[a-zA-Z0-9_]{3,32}$/D',$name)) reply(422);
    return strtolower($name);
}
function directory(): string {
    $dir=getenv('PLANNER_DATA') ?: dirname(__DIR__).'/planner-private/accounts';
    if(!is_dir($dir) && !@mkdir($dir,0700,true) && !is_dir($dir)) reply(500);
    $root=realpath($_SERVER['DOCUMENT_ROOT']??'');
    $path=realpath($dir);
    if(!$path || (PHP_SAPI!=='cli' && (!$root || str_starts_with($path.'/', $root.'/')))) reply(500);
    return $path;
}
function putFile(string $file,string $data):void {
    $tmp=$file.'.tmp';
    if(file_put_contents($tmp,$data)!==strlen($data)||!rename($tmp,$file)) reply(500);
}
function lockFile(string $file){
    $lock=fopen($file,'c');
    if(!$lock||!flock($lock,LOCK_EX)) reply(503);
    return $lock;
}
function loadUser(string $file):array {
    if(!is_file($file))reply(401);
    return json_decode(file_get_contents($file),true,8,JSON_THROW_ON_ERROR);
}
function saveUser(string $file,array $user):void{
    putFile($file,json_encode($user,JSON_THROW_ON_ERROR));
}
function issueReset(string $name):string{
    $file=directory().'/'.checkName($name).'/account.json';
    if(!is_file($file))reply(404);
    $lock=lockFile(dirname($file).'/lock');
    $user=loadUser($file);
    $code=bin2hex(random_bytes(16));
    $user['reset']=hash('sha256',$code);
    $user['expires']=time()+1800;
    saveUser($file,$user);
    return $code;
}
