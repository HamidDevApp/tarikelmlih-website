const escapeHtml = (value) =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: 'JSON invalide.' });
    }
  }

  const {
    type = 'contact',
    name = '',
    email = '',
    phone = '',
    organization = '',
    subject = '',
    service = '',
    date = '',
    time = '',
    message = ''
  } = body || {};

  if (!name.trim() || !isValidEmail(email)) {
    return res.status(400).json({
      ok: false,
      error: 'Veuillez renseigner votre nom et une adresse email valide.'
    });
  }

  if (type === 'contact' && !message.trim()) {
    return res.status(400).json({
      ok: false,
      error: 'Veuillez saisir votre message.'
    });
  }

  if (type === 'booking' && (!phone.trim() || !service.trim() || !date.trim() || !time.trim())) {
    return res.status(400).json({
      ok: false,
      error: 'Veuillez compléter les informations de réservation.'
    });
  }

  const targetEmail = process.env.CONTACT_EMAIL || 'contact@tarikelmlih.com';
  const cleanSubject =
    type === 'booking'
      ? `[Réservation] ${service} — ${name.trim()} (${date} à ${time})`
      : `[Contact] ${subject.trim() || 'Nouvelle demande'} — ${name.trim()}`;

  const textSummary = [
    `Type : ${type === 'booking' ? 'Demande de réservation' : 'Formulaire de contact'}`,
    `Nom : ${name.trim()}`,
    `Email : ${email.trim()}`,
    phone ? `Téléphone : ${phone.trim()}` : null,
    organization ? `Organisation : ${organization.trim()}` : null,
    service ? `Accompagnement : ${service.trim()}` : null,
    date ? `Date souhaitée : ${date.trim()}` : null,
    time ? `Créneau : ${time.trim()}` : null,
    subject ? `Sujet : ${subject.trim()}` : null,
    message ? `\nMessage :\n${message.trim()}` : null
  ]
    .filter(Boolean)
    .join('\n');

  const htmlBody = `
    <div style="font-family:Arial,sans-serif;max-width:600px;color:#1E293B;line-height:1.6;">
      <h2 style="color:#0A1628;border-bottom:2px solid #D4A843;padding-bottom:8px;">
        ${escapeHtml(cleanSubject)}
      </h2>
      <p><strong>Nom :</strong> ${escapeHtml(name.trim())}</p>
      <p><strong>Email :</strong> ${escapeHtml(email.trim())}</p>
      ${phone ? `<p><strong>Téléphone :</strong> ${escapeHtml(phone.trim())}</p>` : ''}
      ${organization ? `<p><strong>Organisation :</strong> ${escapeHtml(organization.trim())}</p>` : ''}
      ${service ? `<p><strong>Service :</strong> ${escapeHtml(service.trim())}</p>` : ''}
      ${date ? `<p><strong>Date souhaitée :</strong> ${escapeHtml(date.trim())}</p>` : ''}
      ${time ? `<p><strong>Créneau :</strong> ${escapeHtml(time.trim())}</p>` : ''}
      ${subject ? `<p><strong>Sujet :</strong> ${escapeHtml(subject.trim())}</p>` : ''}
      ${message ? `<p><strong>Message :</strong><br>${escapeHtml(message.trim()).replace(/\n/g, '<br>')}</p>` : ''}
    </div>
  `;

  try {
    if (process.env.RESEND_API_KEY) {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: process.env.MAIL_FROM || 'Site Tarik El Mlih <onboarding@resend.dev>',
          to: [targetEmail],
          reply_to: email.trim(),
          subject: cleanSubject,
          text: textSummary,
          html: htmlBody
        })
      });

      if (!resp.ok) {
        const errText = await resp.text();
        return res.status(502).json({ ok: false, error: 'Échec envoi Resend', details: errText });
      }
      return res.status(200).json({ ok: true, provider: 'resend' });
    }

    if (process.env.WEB3FORMS_ACCESS_KEY) {
      const resp = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          access_key: process.env.WEB3FORMS_ACCESS_KEY,
          subject: cleanSubject,
          from_name: name.trim(),
          replyto: email.trim(),
          message: textSummary
        })
      });

      const data = await resp.json();
      if (!resp.ok || !data.success) {
        return res.status(502).json({ ok: false, error: 'Échec envoi Web3Forms' });
      }
      return res.status(200).json({ ok: true, provider: 'web3forms' });
    }

    if (process.env.FORMSPREE_ENDPOINT) {
      const resp = await fetch(process.env.FORMSPREE_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          _subject: cleanSubject,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          organization: organization.trim(),
          service: service.trim(),
          date: date.trim(),
          time: time.trim(),
          message: textSummary
        })
      });

      if (!resp.ok) {
        return res.status(502).json({ ok: false, error: 'Échec envoi Formspree' });
      }
      return res.status(200).json({ ok: true, provider: 'formspree' });
    }

    return res.status(501).json({
      ok: false,
      fallback: 'client',
      targetEmail,
      error: 'Aucun fournisseur email serveur configuré (RESEND_API_KEY / WEB3FORMS_ACCESS_KEY / FORMSPREE_ENDPOINT).'
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Erreur serveur lors de l’envoi.' });
  }
}
