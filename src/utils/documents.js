const HEADER = `
  <div style="text-align:center;border-bottom:3px double #1e3a8a;padding-bottom:12px;margin-bottom:20px;">
    <div style="font-size:12px;letter-spacing:1px;color:#475569;">UNIVERSIDAD DEL ZULIA</div>
    <div style="font-size:15px;font-weight:700;color:#1e3a8a;margin-top:2px;">FACULTAD EXPERIMENTAL DE CIENCIAS</div>
    <div style="font-size:12px;color:#475569;margin-top:2px;">LICENCIATURA EN COMPUTACIÓN</div>
    <div style="font-size:12px;color:#475569;">COORDINACIÓN DE PASANTÍAS ACADÉMICAS</div>
  </div>`;

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function formatDateLong(dateValue) {
  if (!dateValue) return 'No definida';
  const date = new Date(`${String(dateValue).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return String(dateValue);
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function buildAcceptanceLetter(data) {
  return `
    <div style="font-family:Georgia,'Times New Roman',serif;color:#0f172a;line-height:1.7;background:#fff;padding:32px;max-width:820px;margin:0 auto;">
      ${HEADER}
      <h2 style="text-align:center;font-size:20px;margin:0 0 6px;">CARTA DE ACEPTACIÓN</h2>
      <p style="text-align:right;font-size:13px;color:#475569;">Fecha: ${escapeHtml(formatDateLong(data.issueDate))}</p>
      <p>Quien suscribe, <strong>${escapeHtml(data.coordinatorName)}</strong>, en su condición de
      Coordinador(a) de Pasantías Académicas de la Licenciatura en Computación de la Universidad del Zulia,
      hace constar que el(la) estudiante <strong>${escapeHtml(data.studentName)}</strong>,
      C.I. <strong>${escapeHtml(data.ci)}</strong>, fue aceptado(a) para realizar sus pasantías académicas
      en la empresa <strong>${escapeHtml(data.companyName)}</strong>, desempeñando el cargo de
      <strong>${escapeHtml(data.offerTitle)}</strong>.</p>
      <table style="width:100%;border-collapse:collapse;margin:18px 0;font-size:13px;">
        <tbody>
          <tr><td style="padding:8px;border:1px solid #cbd5e1;background:#f8fafc;width:45%;">Período</td><td style="padding:8px;border:1px solid #cbd5e1;">Del ${escapeHtml(formatDateLong(data.startDate))} al ${escapeHtml(formatDateLong(data.endDate))}</td></tr>
          <tr><td style="padding:8px;border:1px solid #cbd5e1;background:#f8fafc;">Carga horaria total</td><td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(data.totalHours)} horas (${escapeHtml(data.weeklyHours)} horas semanales)</td></tr>
          <tr><td style="padding:8px;border:1px solid #cbd5e1;background:#f8fafc;">Tutor académico</td><td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(data.academicTutorName)}</td></tr>
          <tr><td style="padding:8px;border:1px solid #cbd5e1;background:#f8fafc;">Tutor empresarial</td><td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(data.businessTutorName)}</td></tr>
        </tbody>
      </table>
      <p>La presente aceptación se emite con fines formativos y de control académico, de conformidad con
      el reglamento de pasantías vigente, dejando constancia de que la vacante fue validada por esta
      coordinación y el tutor empresarial designado por la institución receptora.</p>
      <div style="margin-top:56px;text-align:center;">
        <div style="border-top:1px solid #0f172a;width:280px;margin:0 auto;padding-top:6px;font-size:13px;">
          ${escapeHtml(data.coordinatorName)}<br/>Coordinador(a) de Pasantías Académicas
        </div>
      </div>
    </div>`;
}

export function buildCertificate(data) {
  const academicScore = Number(data.academicScore);
  const businessScore = Number(data.businessScore);
  const finalScore = Number(((academicScore + businessScore) / 2).toFixed(2));
  return `
    <div style="font-family:Georgia,'Times New Roman',serif;color:#0f172a;line-height:1.7;background:#fff;padding:40px;max-width:860px;margin:0 auto;border:6px double #1e3a8a;">
      ${HEADER}
      <h2 style="text-align:center;font-size:24px;letter-spacing:1px;margin:6px 0 2px;color:#1e3a8a;">CONSTANCIA DE CULMINACIÓN</h2>
      <p style="text-align:center;font-size:12px;color:#64748b;margin-top:0;">Pasantías Académicas</p>
      <p style="margin-top:26px;">Se hace constar que el(la) estudiante
      <strong>${escapeHtml(data.studentName)}</strong>, titular de la cédula de identidad
      <strong>${escapeHtml(data.ci)}</strong>, estudiante de la carrera
      <strong>${escapeHtml(data.career)}</strong>, culminó satisfactoriamente el proceso de pasantías
      académicas en <strong>${escapeHtml(data.companyName)}</strong>, bajo la modalidad
      <strong>${escapeHtml(data.modality)}</strong>, en el cargo de
      <strong>${escapeHtml(data.offerTitle)}</strong>.</p>
      <p>El período de ejecución comprendió desde el ${escapeHtml(formatDateLong(data.startDate))}
      hasta el ${escapeHtml(formatDateLong(data.endDate))}, cumpliendo un total de
      <strong>${escapeHtml(data.validatedHours)} de ${escapeHtml(data.totalHours)} horas</strong>
      debidamente validadas por el tutor empresarial y supervisadas por el tutor académico.</p>
      <table style="width:100%;border-collapse:collapse;margin:22px 0;font-size:13px;">
        <tbody>
          <tr><td style="padding:8px;border:1px solid #cbd5e1;background:#f8fafc;">Tutor académico</td><td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(data.academicTutorName)} — Nota: ${escapeHtml(academicScore.toFixed(2))}/20</td></tr>
          <tr><td style="padding:8px;border:1px solid #cbd5e1;background:#f8fafc;">Tutor empresarial</td><td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(data.businessTutorName)} — Nota: ${escapeHtml(businessScore.toFixed(2))}/20</td></tr>
          <tr><td style="padding:8px;border:1px solid #cbd5e1;background:#f8fafc;">Calificación final</td><td style="padding:8px;border:1px solid #cbd5e1;font-weight:700;">${escapeHtml(finalScore.toFixed(2))}/20</td></tr>
        </tbody>
      </table>
      <p>Se expide la presente constancia a los fines académicos y administrativos correspondientes.</p>
      <div style="display:flex;justify-content:space-around;margin-top:60px;font-size:12px;text-align:center;">
        <div style="border-top:1px solid #0f172a;width:230px;padding-top:6px;">${escapeHtml(data.academicTutorName)}<br/>Tutor Académico</div>
        <div style="border-top:1px solid #0f172a;width:230px;padding-top:6px;">${escapeHtml(data.coordinatorName)}<br/>Coordinador(a) de Pasantías</div>
      </div>
      <p style="text-align:center;font-size:11px;color:#64748b;margin-top:36px;">
        Documento generado electrónicamente el ${escapeHtml(formatDateLong(data.issueDate))} — Sistema de Gestión de Pasantías Académicas
      </p>
    </div>`;
}