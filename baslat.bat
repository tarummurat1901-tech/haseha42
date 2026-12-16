start "Sohbet Sunucusu" cmd /k "python App.py"
start "Internet Tuneli" cmd /k "ssh -p 443 -o StrictHostKeyChecking=no -R0:127.0.0.1:5000 qr@a.pinggy.io"
