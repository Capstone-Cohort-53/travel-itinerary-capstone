import validator from 'validator'

/**
 * The trip-invitation email: a "royal summons" in the TripsQueen look, replacing the
 * old three-line email that looked like phishing (no branding, a bare link, a vague subject).
 *
 * Email clients ignore most CSS, so the HTML uses tables and inline styles only, and
 * every font has a web-safe fallback. A plain-text version is sent too, which reads
 * better in some apps and makes spam filters less suspicious.
 */

// TripsQueen palette (the same values as frontend/app/app.css and STYLE_GUIDE.md)
// CHANGED (restyle): ruby replaces watermelon pink, ivory replaces the old cream,
// and soft parchment replaces mist. Lilac and pink are retired.
const NAVY = '#031136'
const BAY = '#434A90' // Royal Indigo
const IVORY = '#FCF8F3'
const GOLD = '#D4AF37'
const RUBY = '#9B111E'
const PARCHMENT = '#F0E6D2' // Soft Parchment

const SITE_NAME = 'TripsQueen'
const SITE_URL = 'https://www.tripsqueen.com'
const SITE_LABEL = 'www.tripsqueen.com'

// PLACEHOLDER: swap in the real logo once it's hosted at a public https URL
// (email apps can't load images from localhost). 240x64 shows well on phones.
const LOGO_URL = 'https://placehold.co/240x64/031136/D4AF37/png?text=TripsQueen+logo'

const ONE_DAY_MS = 24 * 60 * 60 * 1000

export type InviteEmailDetails = {
    inviteeName: string,
    organizerName: string,
    tripTitle: string,
    destination: string,
    startDate: Date,
    endDate: Date,
    inviteLink: string,
    // when the invite stops working; null when it never expires
    expiresAt: Date | null,
}

// trip dates are stored as midnight UTC, so format them in UTC or they slip a day in US time zones
function formatDate (date: Date): string {
    return date.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })
}

/** "The journey begins in 104 days", counted from today (UTC) to the trip's first day. */
export function countdown (startDate: Date, today: Date = new Date()): string {
    const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
    const days = Math.round((startDate.getTime() - todayUtc) / ONE_DAY_MS)
    if (days > 1) return `The journey begins in ${days} days`
    if (days === 1) return 'The journey begins tomorrow'
    if (days === 0) return 'The journey begins today'
    return 'The journey is already underway'
}

/** Subject, HTML and plain-text bodies for one invitation. Names and places are typed by users, so they're escaped in the HTML. */
export function buildInviteEmail (details: InviteEmailDetails): { subject: string, html: string, text: string } {
    const { inviteeName, organizerName, tripTitle, destination, startDate, endDate, inviteLink, expiresAt } = details
    const e = (value: string): string => validator.escape(value)
    const dates = `${formatDate(startDate)} – ${formatDate(endDate)}`
    const whenLeft = countdown(startDate)
    // the expiry is saved as the END of the picked day in the last time zone on Earth (UTC−12),
    // so it's shown in that zone too; in UTC it would read as the next day
    const expiresLine = expiresAt
        ? `This invitation is good through ${expiresAt.toLocaleDateString('en-US', { timeZone: 'Etc/GMT+12', weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}.`
        : ''

    // the subject is plain text: no escaping, but no line breaks either (they'd break the email header)
    const subject = `${organizerName} invites you to ${tripTitle} | ${SITE_NAME}`.replace(/[\r\n]+/g, ' ')

    // the website's fleur-de-lis pattern (frontend/public/backgrounds), so the email matches the site.
    // Email apps need a full public URL, so it's built from the invite link's own address
    // (PUBLIC_URL), which is the same site that serves the image. Navy stays as the fallback color
    // for apps that block images or don't support backgrounds (e.g. desktop Outlook).
    const backgroundUrl = `${new URL(inviteLink).origin}/backgrounds/royal-pattern-tile.jpg`
    const pageBackground = `background-color:${NAVY};background-image:url('${backgroundUrl}');background-repeat:repeat;`

    // one row of the trip-details card
    const detailRow = (label: string, value: string): string => `
              <tr>
                <td style="padding:6px 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${BAY};width:110px;vertical-align:top;">${label}</td>
                <td style="padding:6px 0;font-family:Georgia,'Times New Roman',serif;font-size:17px;color:${NAVY};vertical-align:top;">${value}</td>
              </tr>`

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(subject)}</title>
</head>
<body style="margin:0;padding:0;${pageBackground}">
  <!-- preview text: what inbox lists show next to the subject -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    ${e(organizerName)} has summoned you to ${e(destination)}, ${e(dates)}. ${whenLeft}.
  </div>
  <!-- pattern background: the style for modern apps, the old background attribute for older ones -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" background="${backgroundUrl}" bgcolor="${NAVY}" style="${pageBackground}">
    <tr>
      <td align="center" style="padding:32px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">

          <!-- logo (placeholder until the real one is hosted) -->
          <tr>
            <td align="center" style="padding-bottom:20px;">
              <a href="${SITE_URL}" style="text-decoration:none;">
                <img src="${LOGO_URL}" width="240" height="64" alt="${SITE_NAME}" style="display:block;border:0;color:${GOLD};font-family:Georgia,serif;font-size:24px;font-weight:bold;">
              </a>
            </td>
          </tr>

          <!-- the parchment "decree" -->
          <tr>
            <td style="background:${IVORY};border:3px double ${NAVY};border-radius:18px;padding:36px 28px;">
              <p style="margin:0;text-align:center;font-size:28px;line-height:1;">&#128081;</p>
              <p style="margin:12px 0 0;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:bold;letter-spacing:3px;text-transform:uppercase;color:${BAY};">By royal decree</p>
              <h1 style="margin:12px 0 0;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.15;color:${NAVY};">
                Hear ye, hear ye, <em style="color:${RUBY};">${e(inviteeName)}</em>!
              </h1>
              <p style="margin:18px 0 0;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:18px;line-height:1.5;color:${NAVY};">
                <strong>${e(organizerName)}</strong> requests the honor of your company on a royal getaway:
              </p>
              <p style="margin:10px 0 0;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-style:italic;font-weight:bold;color:${RUBY};">${e(tripTitle)}</p>

              <!-- trip details card -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;background:#ffffff;border:1.5px solid ${NAVY};border-radius:14px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                      ${detailRow('From', e(organizerName))}
                      ${detailRow('Where', e(destination))}
                      ${detailRow('When', e(dates))}
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="background:${PARCHMENT};border-top:1.5px solid ${NAVY};border-radius:0 0 14px 14px;padding:12px 20px;text-align:center;font-family:Georgia,'Times New Roman',serif;font-size:17px;font-style:italic;font-weight:bold;color:${NAVY};">
                    &#9203; ${whenLeft}
                  </td>
                </tr>
              </table>

              <!-- the one button -->
              <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:28px auto 0;">
                <tr>
                  <td style="background:${GOLD};border:1.5px solid ${NAVY};border-radius:999px;">
                    <a href="${inviteLink}" style="display:inline-block;padding:14px 30px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${NAVY};text-decoration:none;">Answer the summons</a>
                  </td>
                </tr>
              </table>
              <p style="margin:14px 0 0;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:${BAY};">
                RSVP, see the itinerary and let ${e(organizerName)} know who you're bringing.${expiresLine ? `<br>${expiresLine}` : ''}
              </p>

              <!-- ADDED (PWA): tip to add TripsQueen to the home screen; the trip pages show the install banner -->
              <p style="margin:18px 0 0;padding:12px 16px;background:${PARCHMENT};border-radius:12px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:${NAVY};">
                &#128241; <strong>Tip:</strong> after you accept, add ${SITE_NAME} to your phone's home screen to keep your trip one tap away, even with no signal.
              </p>

              <!-- fallback link, for apps that hide the button -->
              <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid ${PARCHMENT};font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:${BAY};">
                Button not working? Copy this link into your browser:<br>
                <a href="${inviteLink}" style="color:${BAY};word-break:break-all;">${e(inviteLink)}</a>
              </p>
            </td>
          </tr>

          <!-- footer: who sent this and why, so it doesn't look like spam.
               It sits on a navy strip (after a 20px spacer row) so the small text stays readable over the pattern.
               CHANGED (restyle): ivory text (was a lilac gray) -->
          <tr><td style="height:20px;line-height:20px;font-size:0;">&nbsp;</td></tr>
          <tr>
            <td bgcolor="${NAVY}" style="background-color:${NAVY};border-radius:12px;padding:14px 16px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:${IVORY};">
              Sent by <a href="${SITE_URL}" style="color:${GOLD};text-decoration:none;font-weight:bold;">${SITE_NAME}</a> · <a href="${SITE_URL}" style="color:${IVORY};">${SITE_LABEL}</a><br>
              You're receiving this because ${e(organizerName)} invited you to a trip on ${SITE_NAME}.<br>
              Not expecting it? You can safely ignore this email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

    const text = [
        `Hear ye, hear ye, ${inviteeName}!`,
        '',
        `By royal decree, ${organizerName} invites you to join "${tripTitle}" on ${SITE_NAME}.`,
        '',
        `From:  ${organizerName}`,
        `Where: ${destination}`,
        `When:  ${dates}`,
        `${whenLeft}.`,
        '',
        `Answer the summons (RSVP and see the itinerary): ${inviteLink}`,
        ...(expiresLine ? [expiresLine] : []),
        '',
        `Tip: after you accept, add ${SITE_NAME} to your phone's home screen to keep your trip one tap away, even with no signal.`,
        '',
        `Sent by ${SITE_NAME} (${SITE_LABEL}). You're receiving this because ${organizerName} invited you to a trip.`,
        'Not expecting it? You can safely ignore this email.',
    ].join('\n')

    return { subject, html, text }
}
