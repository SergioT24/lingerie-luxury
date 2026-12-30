"""Envío transaccional por SMTP; el backend nunca devuelve links ni códigos al cliente."""
import smtplib
from email.message import EmailMessage

from flask import current_app


class ErrorCorreo(RuntimeError):
    """El proveedor de correo no está listo o rechazó el envío."""


def enviar_correo(destinatario, asunto, texto, html=None):
    config = current_app.config
    if not all((config.get('SMTP_HOST'), config.get('SMTP_FROM_EMAIL'))):
        raise ErrorCorreo('El servicio de correo no está configurado.')

    mensaje = EmailMessage()
    mensaje['From'] = config['SMTP_FROM_EMAIL']
    mensaje['To'] = destinatario
    mensaje['Subject'] = asunto
    mensaje.set_content(texto)
    if html:
        mensaje.add_alternative(html, subtype='html')

    try:
        with smtplib.SMTP(config['SMTP_HOST'], config['SMTP_PORT'], timeout=10) as smtp:
            smtp.ehlo()
            if config.get('SMTP_USE_TLS'):
                smtp.starttls()
                smtp.ehlo()
            if config.get('SMTP_USERNAME'):
                smtp.login(config['SMTP_USERNAME'], config.get('SMTP_PASSWORD', ''))
            smtp.send_message(mensaje)
    except (OSError, smtplib.SMTPException) as exc:
        current_app.logger.exception('Falló el envío de correo transaccional.')
        raise ErrorCorreo('No pudimos enviar el correo. Intentá nuevamente más tarde.') from exc
