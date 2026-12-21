import fs from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
import * as zlib from 'node:zlib'
import {spawn,spawnSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {once} from 'node:events'

const root=dirname(fileURLToPath(import.meta.url))
const base=()=>'http://127.0.0.1:'+(Number(process.env.PORT)||8786)
export async function checkRunning(url=base()+'/status',timeoutMs=450){
 try{
  const res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(timeoutMs)})
  res.body?.cancel().catch(()=>{})
  return res.status===200
 }catch{return false}
}

function uint(n){
 const buf=Buffer.alloc(4)
 buf.writeUInt32BE(n)
 return buf
}
function chunk(name,data){
 const body=Buffer.concat([Buffer.from(name),data])
 return Buffer.concat([uint(data.length),body,uint(zlib.crc32(body))])
}
export function makeCatPng(){
 const raw=Buffer.alloc(256*1025)
 // Sample pixel centres in the favicon's 64 × 64 coordinate system.
 function pixel(x,y){
  function rect(l,t,w,h,r=0){
   const dx=Math.max(l+r-x,0,x-l-w+r),dy=Math.max(t+r-y,0,y-t-h+r)
   return dx*dx+dy*dy<=r*r
  }
  if(!rect(0,0,64,64,15))return 0
  if(rect(14,26,36,19,3)){
   if(rect(22,36,3,3)||rect(29,36,3,3))return 0xffe699
   if(rect(26,39,2,1.5))return 0xff9a8b
   if(rect(18,30,3,2)||rect(32,30,3,2)||
      rect(18,32,5,2)||rect(30,32,5,2)||
      rect(18,34,17,7)||rect(20,41,13,2))return 0x171529
   for(const row of [29,33,37,41])if(rect(37,row-1,10,2,1))return 0xf4be89
   return 0x2f2847
  }
  if(rect(9,21,46,29,7))return 0xf7ba7d
  if(rect(9,23,46,30,7))return 0xc87a6a
  if(Math.hypot(x-45,y-12.5)<=3)return 0xffcf8e
  const t=Math.max(0,Math.min(1,((x-25)*19-(y-22)*9)/(19**2+9**2)))
  if(Math.hypot(x-25-19*t,y-22+9*t)<=1.5)return 0xf7b97c
  return 0x231f3a
 }
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  const rgb=pixel((x+.5)/4,(y+.5)/4)
  if(rgb)raw.writeUInt32BE(rgb*256+255,y*1025+1+x*4)
 }
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([uint(256),uint(256),Buffer.from([8,6,0,0,0])])),
  chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
export function makeIcns(png){
 return Buffer.concat([Buffer.from('icns'),uint(16+png.length),Buffer.from('ic08'),uint(8+png.length),png])
}
export function makeIco(png){
 const header=Buffer.from('00000100010000000000010020000000000016000000','hex')
 header.writeUInt32LE(png.length,14)
 return Buffer.concat([header,png])
}
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'"
export function installMacApp({projectDir,nodePath=process.execPath,targetDir}){
 const app=join(targetDir,'Raven FM.app'),contents=join(app,'Contents')
 for(const sub of ['MacOS','Resources'])fs.mkdirSync(join(contents,sub),{recursive:true})
 fs.writeFileSync(join(contents,'Info.plist'),`<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Raven FM</string>
<key>CFBundleIdentifier</key><string>com.raven.fm</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleExecutable</key><string>RavenFM</string>
<key>CFBundleIconFile</key><string>AppIcon.icns</string>
<key>LSUIElement</key><true/>
</dict></plist>`)
 fs.writeFileSync(join(contents,'Resources/AppIcon.icns'),makeIcns(makeCatPng()))
 const exe=join(contents,'MacOS/RavenFM')
 fs.writeFileSync(exe,`#!/bin/sh
export PATH=${quote(dirname(nodePath))}:/opt/homebrew/bin:/usr/local/bin:$PATH
cd ${quote(projectDir)} || exit 1
exec ${quote(nodePath)} launcher.mjs start >> .radio-server.log 2>&1
`)
 fs.chmodSync(exe,0o755)
 return app
}
export function prepareWindowsFiles({projectDir,nodePath=process.execPath}){
 const iconPath=join(projectDir,'.raven-fm-icon.ico'),vbsPath=join(projectDir,'.raven-fm-launch.vbs')
 fs.writeFileSync(iconPath,makeIco(makeCatPng()))
 const vb=s=>'"'+s.replaceAll('"','""')+'"'
 const script=['Set shell = CreateObject("WScript.Shell")',
  'shell.CurrentDirectory = '+vb(projectDir),
  'shell.Run '+vb('"'+nodePath+'" launcher.mjs start')+', 0, False']
 fs.writeFileSync(vbsPath,'\ufeff'+script.join('\r\n'),'utf16le')
 return {iconPath,vbsPath}
}
export function installWindowsShortcut(options){
 const {iconPath,vbsPath}=prepareWindowsFiles(options)
 const cmd=`$ErrorActionPreference='Stop'
 $w=New-Object -ComObject WScript.Shell
 $p=Join-Path ($w.SpecialFolders.Item('Desktop')) 'Raven FM.lnk'
 $s=$w.CreateShortcut($p)
 $s.TargetPath=Join-Path $env:SystemRoot 'System32\\wscript.exe'
 $s.Arguments='"'+$env:FM_VBS+'"'
 $s.WorkingDirectory=$env:FM_DIR
 $s.IconLocation=$env:FM_ICON+',0'
 $s.Save()
 if (!(Test-Path -LiteralPath $p)){exit 1}`
 const r=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',cmd],
  {windowsHide:true,env:{...process.env,FM_DIR:options.projectDir,FM_ICON:iconPath,FM_VBS:vbsPath}})
 if(r.status!==0)throw Error('桌面快捷方式创建失败，请检查 PowerShell 和桌面权限，或双击启动电台.bat')
 return '桌面 Raven FM.lnk'
}
export function setupRadio({projectDir=root,platform=process.platform}={}){
 if(parseInt(process.versions.node)<22){console.error('需要 Node.js 22 或更高版本');return 1}
 const template=join(projectDir,'profile.example.md')
 if(fs.existsSync(template)){
  try{fs.copyFileSync(template,join(projectDir,'profile.md'),fs.constants.COPYFILE_EXCL)}
  catch(e){if(e.code!=='EEXIST')throw e}
 }
 if(platform==='darwin'){
  for(const targetDir of ['/Applications',join(homedir(),'Applications'),join(homedir(),'Desktop')]){
   try{console.log('已创建',installMacApp({projectDir,targetDir}));return 0}
   catch(e){console.warn(targetDir,e.message)}
  }
  console.error('无法创建应用，请检查目录权限或使用启动电台.command')
  return 1
 }
 if(platform==='win32'){
  try{console.log('已创建',installWindowsShortcut({projectDir}))}
  catch(e){console.error(e.message);return 1}
 }else console.log('档案初始化完成，本平台请使用 npm start')
 return 0
}

async function detached(command,args,options={}){
 const child=spawn(command,args,{detached:true,windowsHide:true,stdio:'ignore',...options})
 await once(child,'spawn')
 child.unref()
}
export async function openAppWindow(){
 const url=base()+'/#desktop',args=['--app='+url,'--window-size=940,820']
 if(process.platform==='darwin'){
  for(const name of ['Google Chrome','Microsoft Edge']){
   if(spawnSync('/usr/bin/open',['-na',name,'--args',...args]).status===0)return
  }
  return detached('/usr/bin/open',[url])
 }
 if(process.platform==='win32'){
  for(const path of ['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe']){
   for(const dir of [process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]){
    if(dir&&fs.existsSync(join(dir,path)))return detached(join(dir,path),args)
   }
  }
  return detached('rundll32.exe',['url.dll,FileProtocolHandler',url])
 }
 return detached('xdg-open',[url])
}
function prepareServer(cwd,fd){
 const opts={cwd,windowsHide:true,stdio:['ignore',fd,fd]}
 const lock=join(cwd,'package-lock.json')
 const snapshot=()=>fs.existsSync(lock)?fs.readFileSync(lock,'utf8'):null
 const before=snapshot()
 if(fs.existsSync(join(cwd,'.git'))){
  spawnSync('git',['-c','http.lowSpeedLimit=1000','-c','http.lowSpeedTime=5','pull','--ff-only'],
   {...opts,timeout:8000,killSignal:'SIGKILL',env:{...process.env,GIT_TERMINAL_PROMPT:'0'}})
 }
 if(before!==snapshot()||!fs.existsSync(join(cwd,'node_modules/NeteaseCloudMusicApi/package.json'))){
  const win=process.platform==='win32'
  const result=spawnSync(win?'npm.cmd':'npm',['ci','--ignore-scripts','--no-audit','--no-fund','--fetch-retries=1'],{...opts,shell:win})
  if(result.status!==0)throw Error('依赖安装失败，请查看 .radio-server.log')
 }
 if(process.platform==='darwin'){
  const modified=file=>fs.statSync(join(cwd,file),{throwIfNoEntry:false})?.mtimeMs||0
  if(!modified('.radio-keychain')||modified('radio-keychain.m')>modified('.radio-keychain'))
   spawnSync('/usr/bin/clang',['-fobjc-arc','-framework','Security','-framework','Foundation','radio-keychain.m','-o','.radio-keychain'],opts)
 }
}
export async function startRadio({projectDir=root,open=openAppWindow}={}){
 if(await checkRunning())return open()
 // Serialize simultaneous clicks during updates and dependency installation.
 const lock=join(projectDir,'.radio-launch.lock')
 try{fs.writeFileSync(lock,String(process.pid),{flag:'wx'})}
 catch(e){
  if(e.code!=='EEXIST')throw e
  const pid=Number(fs.readFileSync(lock,'utf8'))
  if(pid)try{process.kill(pid,0)}catch(err){
   if(err.code==='ESRCH'){fs.unlinkSync(lock);return startRadio({projectDir,open})}
  }
  return
 }
 try{
  if(await checkRunning())return open()
  const fd=fs.openSync(join(projectDir,'.radio-server.log'),'a',0o600)
  try{
   prepareServer(projectDir,fd)
   await detached(process.execPath,['server.mjs'],{cwd:projectDir,env:{...process.env,RADIO_AUTO_EXIT:'1'},stdio:['ignore',fd,fd]})
  }finally{fs.closeSync(fd)}
  const end=Date.now()+6000
  while(Date.now()<end){
   if(await checkRunning(undefined,Math.min(350,end-Date.now())))return open()
   await sleep(120)
  }
  throw Error('服务未就绪，请查看 .radio-server.log')
 }finally{fs.unlinkSync(lock)}
}
export async function main(action=process.argv[2]){
 if(action==='setup')return setupRadio()
 if(action==='start'){await startRadio();return 0}
 console.error('用法：node launcher.mjs setup 或 start')
 return 1
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{process.exitCode=await main()}catch(e){console.error(e.message);process.exitCode=1}
}
