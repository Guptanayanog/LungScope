const PDFDocument = require('pdfkit');

function generateAnalysisReportPdf({
  reportCode,
  scan,
  originalImageBuffer = null,
  heatmapOverlayBuffer = null,
  doctorReview = null,
  doctorUser = null,
}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 45, size: 'A4' });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header Banner
      doc.rect(0, 0, doc.page.width, 82).fill('#101B35');
      doc
        .fillColor('#FFFFFF')
        .fontSize(20)
        .font('Helvetica-Bold')
        .text('LungScope AI', 45, 22);
      doc
        .fillColor('#22D3EE')
        .fontSize(10)
        .font('Helvetica')
        .text('AI-Assisted Chest X-ray Decision-Support Report', 45, 48);
      doc
        .fillColor('#CBD5E1')
        .fontSize(9)
        .text(`Report ID: ${reportCode}`, 360, 26, { align: 'right', width: 190 })
        .text(`Generated: ${new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC`, 360, 42, {
          align: 'right',
          width: 190,
        });

      doc.moveDown(3);
      doc.fillColor('#172033');

      // Metadata Section
      doc.fontSize(12).font('Helvetica-Bold').text('Scan & Model Information');
      doc.moveTo(45, doc.y + 3).lineTo(550, doc.y + 3).strokeColor('#E2E8F0').stroke();
      doc.moveDown(0.6);

      const metaRows = [
        ['Scan ID', String(scan._id)],
        ['Patient Reference ID', scan.patientReference],
        ['Original File', scan.originalFileName],
        ['Upload Date', scan.uploadDate ? new Date(scan.uploadDate).toUTCString() : 'N/A'],
        ['Analysis Date', scan.analysisDate ? new Date(scan.analysisDate).toUTCString() : 'N/A'],
        ['Analysis Status', scan.analysisStatus.toUpperCase()],
        ['Model Architecture / Version', `${scan.modelName || 'DenseNet121'} (${scan.modelVersion || 'N/A'})`],
        ['Dataset Reference', scan.datasetInfo || 'Not specified'],
      ];
      if (scan.isDemoResult) {
        metaRows.push(['Notice', 'DEMO MODE OUTPUT (Uncalibrated demo weights; non-clinical)']);
      }

      doc.fontSize(9.5);
      metaRows.forEach(([k, v]) => {
        doc.font('Helvetica-Bold').fillColor('#475569').text(`${k}: `, { continued: true });
        doc.font('Helvetica').fillColor('#172033').text(String(v));
      });

      doc.moveDown(0.8);

      // Images side by side (if embeddable raster PNG/JPEG)
      const isRaster = !scan.imageMetadata?.isDicom && originalImageBuffer;
      if (isRaster || heatmapOverlayBuffer) {
        doc.fontSize(12).font('Helvetica-Bold').fillColor('#172033').text('Radiograph & Explanatory Visualization');
        doc.moveTo(45, doc.y + 3).lineTo(550, doc.y + 3).strokeColor('#E2E8F0').stroke();
        doc.moveDown(0.6);

        const imgY = doc.y;
        try {
          if (isRaster) {
            doc.image(originalImageBuffer, 45, imgY, { fit: [230, 175] });
            doc.fontSize(8.5).fillColor('#64748B').text('Original Chest Radiograph', 45, imgY + 180);
          } else {
            doc
              .fontSize(9)
              .fillColor('#64748B')
              .text('DICOM source image stored privately (preview omitted in PDF).', 45, imgY + 20, {
                width: 220,
              });
          }
          if (heatmapOverlayBuffer) {
            doc.image(heatmapOverlayBuffer, 305, imgY, { fit: [230, 175] });
            doc
              .fontSize(8.5)
              .fillColor('#64748B')
              .text(
                `Explanatory Grad-CAM Overlay (${scan.heatmapTargetFinding || 'Top Finding'}) - Not a clinical segmentation`,
                305,
                imgY + 180,
                { width: 240 }
              );
          }
          doc.y = imgY + 210;
        } catch (_imgErr) {
          doc.fontSize(9).fillColor('#64748B').text('Image preview could not be embedded into PDF.');
          doc.moveDown();
        }
      }

      // AI Model Predictions Table
      if (doc.y > 600) doc.addPage();
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#172033').text('AI Model Prediction Scores');
      doc.moveTo(45, doc.y + 3).lineTo(550, doc.y + 3).strokeColor('#E2E8F0').stroke();
      doc.moveDown(0.5);

      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#475569');
      const headerY = doc.y;
      doc.text('Finding', 45, headerY);
      doc.text('Model Score', 210, headerY);
      doc.text('Status', 285, headerY);
      doc.text('Interpretation', 375, headerY);
      doc.moveDown(0.8);

      doc.font('Helvetica').fontSize(8.5);
      (scan.findings || []).forEach((f) => {
        if (doc.y > 730) doc.addPage();
        const rowY = doc.y;
        doc.fillColor('#172033').text(f.name, 45, rowY, { width: 160 });
        doc.text(Number(f.score).toFixed(4), 210, rowY, { width: 65 });
        doc
          .fillColor(f.flagged ? '#B91C1C' : '#334155')
          .text(f.flagged ? 'Possible Finding' : 'Not Flagged', 285, rowY, { width: 85 });
        doc
          .fillColor('#475569')
          .text(f.flagged ? 'Requires clinical interpretation' : 'Does not rule out disease', 375, rowY, {
            width: 175,
          });
        doc.moveDown(0.65);
      });

      doc.moveDown(0.8);

      // Authorized Doctor Review Section ONLY if a real doctor actually reviewed it
      if (doctorReview) {
        if (doc.y > 650) doc.addPage();
        doc.fontSize(12).font('Helvetica-Bold').fillColor('#101B35').text('Verified Physician Interpretation');
        doc.moveTo(45, doc.y + 3).lineTo(550, doc.y + 3).strokeColor('#2563EB').stroke();
        doc.moveDown(0.5);
        doc.fontSize(9.5).font('Helvetica-Bold').fillColor('#172033');
        doc.text(
          `Reviewed By: ${doctorUser?.fullName || 'Verified Physician'} (${
            doctorUser?.doctorVerification?.specialty || 'Medical Reviewer'
          })`
        );
        doc.font('Helvetica').text(`Review Status: ${doctorReview.reviewStatus}`);
        doc.text(`Reviewed At: ${new Date(doctorReview.reviewedAt).toUTCString()}`);
        doc.moveDown(0.3);
        doc.font('Helvetica-Bold').text('Human Interpretation:');
        doc.font('Helvetica').text(doctorReview.humanInterpretation);
        if (doctorReview.reviewNotes) {
          doc.moveDown(0.3);
          doc.font('Helvetica-Bold').text('Additional Notes:');
          doc.font('Helvetica').text(doctorReview.reviewNotes);
        }
        doc.moveDown(0.8);
      } else {
        doc
          .fontSize(9)
          .font('Helvetica-Oblique')
          .fillColor('#64748B')
          .text('Physician Review Status: Not yet reviewed by a verified clinician.');
        doc.moveDown(0.8);
      }

      // Limitations & Medical Safety Disclaimer
      if (doc.y > 660) doc.addPage();
      doc.rect(45, doc.y, 505, 88).fillAndStroke('#F8FAFC', '#CBD5E1');
      const boxY = doc.y + 10;
      doc
        .fillColor('#101B35')
        .fontSize(10)
        .font('Helvetica-Bold')
        .text('IMPORTANT MEDICAL SAFETY DISCLAIMER', 57, boxY);
      doc
        .fillColor('#334155')
        .fontSize(8.5)
        .font('Helvetica')
        .text(
          'This AI-assisted analysis is intended for research and decision support only. It does NOT establish a medical diagnosis, ' +
            'model scores are not calibrated disease probabilities unless explicitly validated, and an unflagged result does not rule out disease. ' +
            'A qualified healthcare professional must interpret all imaging studies alongside full clinical history.',
          57,
          boxY + 16,
          { width: 480 }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generateAnalysisReportPdf };
