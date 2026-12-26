"""hold.py server|phone: open one connection, send one line, keep it open."""
import socket,sys,time
if sys.argv[1]=="server":
    s=socket.socket(); s.bind(("10.0.9.9",7000)); s.listen(); c,p=s.accept(); print("connection from",p,flush=True)
    while b:=c.recv(100): print("server app read",b,flush=True)
else:
    c=socket.create_connection(("10.0.9.9",7000)); c.sendall(b"line 1\n"); time.sleep(15)
