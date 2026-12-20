# Seguridad VPS — InspeCheck

Guía paso a paso para exponer la app vía dominio (sin `IP:3000`), protegerla de ataques DDoS/fuerza bruta, y cerrar el servidor al mínimo necesario.

## Orden general

1. Comprar dominio
2. Cloudflare (DNS + proxy)
3. DNS record apuntando al VPS
4. Instalar Nginx y SSL (certificado origen de Cloudflare)
5. Configurar Nginx (reverse proxy)
6. Cerrar puerto 3000 al público
7. Firewall (ufw) restringido a IPs de Cloudflare
8. fail2ban (protección SSH)
9. Hardening de Cloudflare (WAF, Bot Fight Mode, Rate Limiting)
10. Mejorar login de la app (a futuro)

---

## 1-3. Dominio + Cloudflare

- Comprar dominio en cualquier registrador.
- Crear cuenta en Cloudflare, agregar el dominio.
- Cloudflare da 2 nameservers → configurarlos en el registrador del dominio.
- Esperar propagación.
- Crear DNS record tipo `A`, nombre `@` (o `www`), valor = IP del VPS.
- **Activar la nube naranja (proxy)** — esto habilita la protección DDoS de Cloudflare.

---

## 4. Instalar Nginx y configurar Certificado SSL (Cloudflare Origin Certificate)

Primero instalamos Nginx:

```bash
sudo apt update
sudo apt install nginx -y
sudo systemctl enable nginx
```

Luego generamos el certificado SSL en el panel de Cloudflare:
- **SSL/TLS → Origin Server → Create Certificate** (opciones por defecto).
- Copiar los dos bloques generados: **Origin Certificate** y **Private Key**.

En el VPS, creamos el directorio para el SSL y guardamos los archivos:

```bash
sudo mkdir -p /etc/nginx/ssl

sudo nano /etc/nginx/ssl/cloudflare-origin.pem
# pegar el "Origin Certificate"

sudo nano /etc/nginx/ssl/cloudflare-origin.key
# pegar la "Private Key"

sudo chmod 600 /etc/nginx/ssl/cloudflare-origin.key
```

En Cloudflare, configuramos: **SSL/TLS → Overview → modo "Full (strict)"**.

---

## 5. Configurar Nginx (reverse proxy)

Una vez que los certificados ya están creados en el VPS, configuramos el sitio en Nginx.

Crear configuración del sitio:

```bash
sudo nano /etc/nginx/sites-available/inspecheck
```

Pegar (ajustar `tudominio.com`):

```nginx
server {
    listen 80;
    server_name tudominio.com www.tudominio.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name tudominio.com www.tudominio.com;

    ssl_certificate /etc/nginx/ssl/cloudflare-origin.pem;
    ssl_certificate_key /etc/nginx/ssl/cloudflare-origin.key;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Activar el sitio, probar la configuración (que ahora pasará sin errores) y reiniciar el servicio:

```bash
sudo ln -s /etc/nginx/sites-available/inspecheck /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl restart nginx
```

---

## 6. Cerrar el puerto 3000 al público

En `docker-compose.yml` del VPS:

```yaml
  nextjs:
    image: ghcr.io/roa26/inspecheck:latest
    ports:
      - "127.0.0.1:3000:3000"   # antes: "3000:3000"
```

Aplicar:

```bash
docker compose up -d
```

Con esto el puerto 3000 solo escucha en `localhost` — accesible para Nginx, invisible desde internet.

---

## 7. Firewall (ufw) restringido a IPs de Cloudflare

```bash
sudo apt install ufw -y

sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH

for ip in $(curl -s https://www.cloudflare.com/ips-v4); do
  sudo ufw allow from $ip to any port 80 proto tcp
  sudo ufw allow from $ip to any port 443 proto tcp
done

for ip in $(curl -s https://www.cloudflare.com/ips-v6); do
  sudo ufw allow from $ip to any port 80 proto tcp
  sudo ufw allow from $ip to any port 443 proto tcp
done

sudo ufw enable
```

Verificar:

```bash
sudo ufw status
```

### Automatizar actualización de IPs de Cloudflare (cambian ocasionalmente)

Crear el script:

```bash
sudo nano /usr/local/bin/update-cloudflare-ips.sh
```

Contenido:

```bash
#!/bin/bash

# Borra reglas anteriores relacionadas a los puertos 80/443 (evita duplicados y IPs viejas)
sudo ufw status numbered | grep "80\|443" | grep -oP '^\[\s*\K[0-9]+' | sort -rn | while read num; do
  sudo ufw --force delete "$num"
done

# Vuelve a permitir SSH por si acaso
sudo ufw allow OpenSSH

# Descarga las IPs actuales de Cloudflare y crea las reglas
for ip in $(curl -s https://www.cloudflare.com/ips-v4); do
  sudo ufw allow from "$ip" to any port 80 proto tcp
  sudo ufw allow from "$ip" to any port 443 proto tcp
done

for ip in $(curl -s https://www.cloudflare.com/ips-v6); do
  sudo ufw allow from "$ip" to any port 80 proto tcp
  sudo ufw allow from "$ip" to any port 443 proto tcp
done

sudo ufw reload

echo "$(date): Reglas de Cloudflare actualizadas" >> /var/log/cloudflare-ufw-update.log
```

Permisos y prueba manual:

```bash
sudo chmod +x /usr/local/bin/update-cloudflare-ips.sh
sudo /usr/local/bin/update-cloudflare-ips.sh
sudo ufw status
```

Programar en cron (mensual, día 1 a las 3 AM):

```bash
sudo crontab -e
```

Agregar:

```
0 3 1 * * /usr/local/bin/update-cloudflare-ips.sh
```

Verificar:

```bash
sudo crontab -l
```

Ver historial de actualizaciones:

```bash
cat /var/log/cloudflare-ufw-update.log
```

> Si Cloudflare cambia rangos con más frecuencia, cambiar el cron a semanal: `0 3 * * 0`

---

## 8. fail2ban (protección SSH contra fuerza bruta)

```bash
sudo apt install fail2ban -y

sudo nano /etc/fail2ban/jail.local
```

Contenido:

```ini
[sshd]
enabled = true
port = 22
maxretry = 5
findtime = 600
bantime = 3600
```

(Si el puerto SSH fue cambiado del 22 por defecto, ajustar `port` aquí.)

Activar:

```bash
sudo systemctl enable fail2ban
sudo systemctl restart fail2ban
```

Verificar:

```bash
sudo fail2ban-client status sshd
```

Banea automáticamente una IP tras 5 intentos fallidos en 10 minutos, por 1 hora.

---

## 9. Hardening de Cloudflare (panel web)

- **Security → Bots** → activar **Bot Fight Mode**.
- **Security → WAF** → confirmar que las Managed Rules gratuitas estén activas (no solo en modo "log").
- **Security → Settings → Security Level** → poner en "Medium" o "High".
- **Security → Rate Limiting Rules** → crear regla limitando requests a rutas sensibles (ej. `/api/auth/login` a ~5 req/min por IP).
- **SSL/TLS → Edge Certificates → Always Use HTTPS** → activar.

---

## 10. Login de la app (pendiente, a futuro)

Una vez la infraestructura esté protegida, mejorar:
- Contraseñas hasheadas (bcrypt) en vez de texto plano.
- Rate limiting a nivel de API (además del de Cloudflare).
- Reemplazar credenciales de prueba (`admin/admin`) por credenciales reales.

---

## Resumen de qué protege cada capa

| Capa | Protege contra |
|------|-----------------|
| Cloudflare proxy (nube naranja) | DDoS volumétrico, oculta IP real |
| ufw restringido a IPs Cloudflare | Ataques directos a la IP del VPS sin pasar por Cloudflare |
| Puerto 3000 solo en localhost | Acceso directo a la app saltándose Nginx/Cloudflare |
| fail2ban | Fuerza bruta contra SSH |
| WAF + Bot Fight Mode + Rate Limiting (Cloudflare) | Bots, scraping, fuerza bruta a nivel de aplicación |
| Login con bcrypt + rate limit propio (futuro) | Robo de credenciales si logran llegar hasta la app |
