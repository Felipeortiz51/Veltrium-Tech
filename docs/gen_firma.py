import base64, os

with open(r'C:\Users\lorti\Desktop\Veltrium_ERP\public\logo-veltrium.png', 'rb') as f:
    b64 = 'data:image/png;base64,' + base64.b64encode(f.read()).decode()

html = """<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Firma Email - Veltrium Group</title>
  <style>
    body { background:#e8e8e8; display:flex; justify-content:center; padding:40px 20px; font-family:Arial,sans-serif; margin:0; }
    .wrap { max-width:680px; width:100%; }
    .label { text-align:center; color:#666; margin-bottom:14px; font-size:13px; }
    .box { background:white; padding:40px; border-radius:10px; box-shadow:0 4px 20px rgba(0,0,0,.12); }
    .btn { display:block; margin:22px auto 0; padding:12px 32px; background:#1A324A; color:white; border:none; border-radius:6px; cursor:pointer; font-size:14px; font-weight:600; }
    .btn:hover { background:#0D1B2A; }
    .note { text-align:center; font-size:11px; color:#aaa; margin-top:10px; }
  </style>
</head>
<body>
<div class="wrap">
  <p class="label">Vista previa de la firma de correo — Veltrium Group</p>
  <div class="box">

    <table id="firma-veltrium" cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;max-width:560px;width:100%;">
      <tbody>

        <!-- BARRA DORADA SUPERIOR -->
        <tr><td colspan="2" style="height:4px;background:linear-gradient(90deg,#B8860B,#D4A84B,#AB8755);border-radius:2px 2px 0 0;"></td></tr>

        <!-- FILA PRINCIPAL: fondo blanco para que el logo se vea bien -->
        <tr>
          <!-- COLUMNA LOGO: fondo BLANCO, separador azul marino a la derecha -->
          <td style="background:#FFFFFF;padding:20px 22px 20px 20px;vertical-align:middle;border-right:3px solid #1A324A;">
            <div style="text-align:center;">
              <img src=\"""" + b64 + """\" alt="Veltrium Group" width="74" height="74" style="display:block;margin:0 auto;border:0;">
              <div style="margin-top:7px;font-size:14px;font-weight:700;letter-spacing:.5px;">
                <span style="color:#1A324A;">Veltrium</span><span style="color:#B8860B;">Group</span>
              </div>
              <div style="font-size:7px;letter-spacing:2.5px;color:#AB8755;text-transform:uppercase;margin-top:3px;">Servicios Industriales</div>
            </div>
          </td>
          <!-- COLUMNA DATOS: fondo blanco limpio -->
          <td style="background:#FFFFFF;padding:20px 22px;vertical-align:middle;">
            <div style="font-size:16px;font-weight:700;color:#1A324A;margin-bottom:2px;">Administracion</div>
            <div style="font-size:11px;color:#B8860B;font-weight:600;text-transform:uppercase;letter-spacing:.8px;margin-bottom:13px;">[Tu Cargo]</div>
            <table cellpadding="0" cellspacing="0" border="0" style="font-size:12px;color:#444;">
              <tr>
                <td style="padding-right:8px;padding-bottom:5px;color:#1A324A;font-weight:700;font-size:10px;text-transform:uppercase;">Tel.</td>
                <td style="padding-bottom:5px;"><a href="tel:+56912345678" style="color:#0D1B2A;text-decoration:none;">+56 9 1234 5678</a></td>
              </tr>
              <tr>
                <td style="padding-right:8px;padding-bottom:5px;color:#1A324A;font-weight:700;font-size:10px;text-transform:uppercase;">Mail</td>
                <td style="padding-bottom:5px;"><a href="mailto:admin@veltriumgroup.cl" style="color:#1A324A;text-decoration:none;">admin@veltriumgroup.cl</a></td>
              </tr>
              <tr>
                <td style="padding-right:8px;padding-bottom:5px;color:#1A324A;font-weight:700;font-size:10px;text-transform:uppercase;">Web</td>
                <td style="padding-bottom:5px;"><a href="https://veltriumgroup.cl" style="color:#B8860B;text-decoration:none;font-weight:600;">veltriumgroup.cl</a></td>
              </tr>
              <tr>
                <td style="padding-right:8px;color:#1A324A;font-weight:700;font-size:10px;text-transform:uppercase;">Loc.</td>
                <td><span style="color:#666;">Antofagasta, Chile</span></td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- BARRA INFERIOR AZUL MARINO CON TEXTO DORADO -->
        <tr>
          <td colspan="2" style="background:#1A324A;padding:9px 20px;border-radius:0 0 4px 4px;">
            <table cellpadding="0" cellspacing="0" border="0" width="100%">
              <tr>
                <td style="font-size:9px;color:#D4A84B;letter-spacing:1.5px;text-transform:uppercase;">Ingenieria - Mantenimiento - Servicios Industriales</td>
                <td style="text-align:right;">
                  <a href="https://linkedin.com/company/veltriumgroup" style="display:inline-block;width:22px;height:22px;background:#B8860B;border-radius:4px;text-align:center;line-height:22px;color:white;font-size:11px;font-weight:bold;text-decoration:none;">in</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- DISCLAIMER -->
        <tr>
          <td colspan="2" style="padding:7px 16px 0;font-size:9px;color:#aaa;line-height:1.5;">
            Este correo electronico y sus archivos adjuntos son confidenciales y de uso exclusivo del destinatario. Si usted no es el destinatario previsto, notifiquenos y elimine este mensaje.
          </td>
        </tr>
      </tbody>
    </table>

  </div>
  <button class="btn" onclick="copiarFirma()">Copiar firma para Gmail / Outlook</button>
  <p class="note">Edita el nombre, cargo y datos en el HTML antes de copiar.</p>
</div>
<script>
function copiarFirma() {
  var el = document.getElementById('firma-veltrium');
  var r = document.createRange();
  r.selectNode(el);
  window.getSelection().removeAllRanges();
  window.getSelection().addRange(r);
  document.execCommand('copy');
  window.getSelection().removeAllRanges();
  var b = document.querySelector('.btn');
  b.textContent = 'Copiado! Pega en tu cliente de correo (Ctrl+V)';
  setTimeout(function(){ b.textContent = 'Copiar firma para Gmail / Outlook'; }, 3000);
}
</script>
</body>
</html>"""

out = r'C:\Users\lorti\Desktop\Veltrium_ERP\docs\firma_email_veltrium_group.html'
with open(out, 'w', encoding='utf-8') as f:
    f.write(html)

print(f"OK - {os.path.getsize(out):,} bytes")
