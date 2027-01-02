"""Notificaciones posteriores a la confirmación de un pedido."""
from decimal import Decimal
from html import escape

import requests
from flask import current_app

from services.correo_service import ErrorCorreo, enviar_correo


def _decimal(valor):
    return Decimal(str(valor)).quantize(Decimal('0.01'))


def _pesos(valor):
    entero = f"{_decimal(valor):,.2f}"
    entero = entero.replace(',', 'X').replace('.', ',').replace('X', '.')
    return f'$ {entero}'


def texto_pedido(pedido):
    lineas = [
        'LINGERIE LUXURY',
        f'Pedido confirmado: {pedido.numero}',
        '',
        f'Cliente: {pedido.nombre}',
        f'Teléfono: {pedido.telefono}',
        f'Dirección: {pedido.direccion}, {pedido.ciudad}, {pedido.provincia} ({pedido.codigo_postal})',
        '',
        'Productos:',
    ]

    for item in pedido.items:
        lineas.append(
            f'- {item.nombre_producto} | Talle {item.talle} | Color {item.color}'
        )
        lineas.append(
            f'  Cantidad: {item.cantidad} | Precio unitario: {_pesos(item.precio_unitario)} '
            f'| Subtotal: {_pesos(item.subtotal)}'
        )

    lineas.extend([
        '',
        f'Subtotal: {_pesos(pedido.subtotal)}',
        f'Envío: Gratis' if pedido.envio == 0 or Decimal(str(pedido.envio)) == 0 else f'Envío: {_pesos(pedido.envio)}',
        f'TOTAL: {_pesos(pedido.total)}',
    ])
    if pedido.notas:
        lineas.extend(['', f'Notas: {pedido.notas}'])
    return '\n'.join(lineas)


def html_pedido(pedido):
    filas = []
    for item in pedido.items:
        filas.append(
            f"""
            <tr>
              <td style="padding:14px 10px;border-bottom:1px solid #eee8e9;text-align:left">
                <strong style="color:#2d2527">{escape(item.nombre_producto)}</strong><br>
                <span style="color:#776e70;font-size:13px">Talle {escape(item.talle)} · Color {escape(item.color)}</span>
              </td>
              <td style="padding:14px 10px;border-bottom:1px solid #eee8e9;text-align:center">{item.cantidad}</td>
              <td style="padding:14px 10px;border-bottom:1px solid #eee8e9;text-align:right">{_pesos(item.precio_unitario)}</td>
              <td style="padding:14px 10px;border-bottom:1px solid #eee8e9;text-align:right"><strong>{_pesos(item.subtotal)}</strong></td>
            </tr>
            """
        )

    envio = 'Gratis' if Decimal(str(pedido.envio)) == 0 else _pesos(pedido.envio)
    notas = (
        f'<p style="margin:18px 0 0;color:#776e70;font-size:13px"><strong>Notas:</strong> {escape(pedido.notas)}</p>'
        if pedido.notas else ''
    )
    return f"""
    <div style="margin:0;padding:24px;background:#f7f3f3;font-family:Arial,sans-serif;color:#2d2527">
      <div style="max-width:680px;margin:auto;background:#ffffff;border:1px solid #ebe3e5">
        <div style="padding:28px;text-align:center;background:#7d2340;color:#fff">
          <div style="font-family:Georgia,serif;font-size:26px">Lingerie Luxury</div>
          <div style="margin-top:8px;font-size:12px;letter-spacing:2px;text-transform:uppercase">Confirmación de pedido</div>
        </div>
        <div style="padding:28px">
          <p style="margin:0 0 18px">Hola, <strong>{escape(pedido.nombre)}</strong>. Gracias por tu compra.</p>
          <p style="margin:0 0 24px;color:#776e70">Pedido <strong style="color:#7d2340">{escape(pedido.numero)}</strong></p>
          <table style="width:100%;border-collapse:collapse;font-size:14px">
            <thead>
              <tr style="background:#faf7f7;color:#776e70;font-size:11px;text-transform:uppercase">
                <th style="padding:10px;text-align:left">Producto</th>
                <th style="padding:10px;text-align:center">Cantidad</th>
                <th style="padding:10px;text-align:right">Precio unitario</th>
                <th style="padding:10px;text-align:right">Subtotal</th>
              </tr>
            </thead>
            <tbody>{''.join(filas)}</tbody>
          </table>
          <table style="width:260px;margin:20px 0 0 auto;font-size:14px">
            <tr><td style="padding:6px 0;color:#776e70">Subtotal</td><td style="padding:6px 0;text-align:right">{_pesos(pedido.subtotal)}</td></tr>
            <tr><td style="padding:6px 0;color:#776e70">Envío</td><td style="padding:6px 0;text-align:right">{envio}</td></tr>
            <tr><td style="padding:12px 0;border-top:2px solid #7d2340;font-size:17px"><strong>Total</strong></td><td style="padding:12px 0;border-top:2px solid #7d2340;text-align:right;font-size:17px"><strong>{_pesos(pedido.total)}</strong></td></tr>
          </table>
          {notas}
          <p style="margin-top:24px;color:#776e70;font-size:12px">Envío a: {escape(pedido.direccion)}, {escape(pedido.ciudad)}, {escape(pedido.provincia)} ({escape(pedido.codigo_postal)})</p>
        </div>
      </div>
    </div>
    """


def _enviar_whatsapp(pedido):
    config = current_app.config
    destino = ''.join(ch for ch in config.get('WHATSAPP_DESTINO', '') if ch.isdigit())
    texto = texto_pedido(pedido)
    proveedor = (config.get('WHATSAPP_PROVIDER') or '').lower()

    if proveedor == 'meta':
        phone_id = config.get('WHATSAPP_PHONE_NUMBER_ID')
        token = config.get('WHATSAPP_ACCESS_TOKEN')
        if not phone_id or not token or not destino:
            raise RuntimeError('WhatsApp Meta no está configurado.')
        url = f"https://graph.facebook.com/{config.get('WHATSAPP_API_VERSION', 'v22.0')}/{phone_id}/messages"
        respuesta = requests.post(
            url,
            headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'},
            json={
                'messaging_product': 'whatsapp',
                'to': destino,
                'type': 'text',
                'text': {'body': texto, 'preview_url': False},
            },
            timeout=10,
        )
        respuesta.raise_for_status()
        return

    if proveedor == 'twilio':
        sid = config.get('TWILIO_ACCOUNT_SID')
        token = config.get('TWILIO_AUTH_TOKEN')
        remitente = config.get('TWILIO_WHATSAPP_FROM')
        if not sid or not token or not remitente or not destino:
            raise RuntimeError('WhatsApp Twilio no está configurado.')
        respuesta = requests.post(
            f'https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json',
            auth=(sid, token),
            data={'From': remitente, 'To': f'whatsapp:+{destino}', 'Body': texto},
            timeout=10,
        )
        respuesta.raise_for_status()
        return

    raise RuntimeError('No hay proveedor de WhatsApp configurado.')


def enviar_confirmacion_pedido(pedido):
    """Intenta los dos canales y devuelve su estado; nunca altera el pedido."""
    resultado = {'email': False, 'whatsapp': False}

    try:
        enviar_correo(
            pedido.email,
            f'Confirmamos tu pedido {pedido.numero} · Lingerie Luxury',
            texto_pedido(pedido),
            html_pedido(pedido),
        )
        resultado['email'] = True
    except ErrorCorreo as exc:
        current_app.logger.warning('Pedido %s: no se pudo enviar el email: %s', pedido.numero, exc)

    try:
        _enviar_whatsapp(pedido)
        resultado['whatsapp'] = True
    except (RuntimeError, requests.RequestException) as exc:
        current_app.logger.warning('Pedido %s: no se pudo enviar WhatsApp: %s', pedido.numero, exc)

    return resultado
