#!/usr/bin/env python3
import os,signal,subprocess,sys
port=int(sys.argv[1]);assert port in (3031,3032,3033)
r=subprocess.run(['lsof','-t',f'-iTCP:{port}','-sTCP:LISTEN'],capture_output=True,text=True)
for item in r.stdout.split():
 pid=int(item);cmd=subprocess.check_output(['ps','-p',str(pid),'-o','command='],text=True)
 assert '/screenpipeos/target/debug/screenpipe record' in cmd and '/.screenpipeos-test/' in cmd, 'Refusing unrelated process'
 os.kill(pid,signal.SIGTERM)
 print('Stopped disposable engine on',port)
