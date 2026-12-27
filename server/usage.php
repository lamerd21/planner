<?php
declare(strict_types=1);
ini_set('display_errors','0');
function stop(int $status): never { http_response_code($status); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') stop(405);
if (($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') stop(415);
$raw=file_get_contents('php://input',false,null,0,513);
if (!$raw || strlen($raw)>512) stop(400);
$p=json_decode($raw,true,3);
if (!is_array($p) || count($p)!==1 || !is_string($p['last_active']??null)) stop(400);
$format='Y-m-d\TH:i:s\Z';
$stamp=$p['last_active'];
if(strlen($stamp)!==20 || str_contains($stamp,chr(0))) stop(400);
$date=DateTimeImmutable::createFromFormat($format,$stamp,new DateTimeZone('UTC'));
if(!$date || $date->format($format)!==$stamp || abs(time()-$date->getTimestamp())>600) stop(400);
$root=realpath($_SERVER['DOCUMENT_ROOT']);
if (!$root || $root==='/') stop(500);
$dir=dirname($root).'/planner-private';
umask(0077);
if (!is_dir($dir) && !mkdir($dir,0700) && !is_dir($dir)) stop(500);
$lock=fopen($dir.'/lock','c');
if (!$lock || !flock($lock,LOCK_EX)) stop(503);
$file=$dir.'/usage.json';
$old=is_file($file)?json_decode(file_get_contents($file),true):[];
if (($old['last_active']??'') >= $stamp) stop(204);
$json=json_encode(['last_active'=>$stamp],JSON_THROW_ON_ERROR);
if(file_put_contents($file.'.tmp',$json)!==strlen($json)||!rename($file.'.tmp',$file)) stop(500);
stop(204);
