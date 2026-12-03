import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Any
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from app.core.config import settings

class ReportService:
    @staticmethod
    def generate_pdf_certificate(
        report_title: str,
        target_type: str, # "MODEL" or "PREDICTION"
        target_id: str,
        data: Dict[str, Any]
    ) -> str:
        """
        Generates an authentic PDF Cryptographic Audit Certificate using ReportLab.
        Returns the absolute file path to the generated PDF.
        """
        timestamp_sec = int(datetime.now(timezone.utc).timestamp())
        filename = f"Certificate_{target_type}_{target_id}_{timestamp_sec}.pdf"
        output_path = Path(settings.REPORTS_DIR) / filename

        doc = SimpleDocTemplate(
            str(output_path),
            pagesize=letter,
            rightMargin=40,
            leftMargin=40,
            topMargin=40,
            bottomMargin=40
        )

        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            fontSize=22,
            leading=26,
            textColor=colors.HexColor('#0f172a'),
            spaceAfter=6
        )

        subtitle_style = ParagraphStyle(
            'SubtitleStyle',
            parent=styles['Normal'],
            fontSize=11,
            leading=14,
            textColor=colors.HexColor('#475569'),
            spaceAfter=15
        )

        h2_style = ParagraphStyle(
            'H2Style',
            parent=styles['Heading2'],
            fontSize=14,
            leading=18,
            textColor=colors.HexColor('#1e293b'),
            spaceBefore=12,
            spaceAfter=6
        )

        body_style = ParagraphStyle(
            'BodyStyle',
            parent=styles['Normal'],
            fontSize=10,
            leading=14,
            textColor=colors.HexColor('#334155')
        )

        mono_style = ParagraphStyle(
            'MonoStyle',
            parent=styles['Code'],
            fontSize=8,
            leading=11,
            textColor=colors.HexColor('#0f172a')
        )

        elements = []

        # Header
        elements.append(Paragraph("MODELPROOF AUDIT CERTIFICATE", title_style))
        elements.append(Paragraph("Blockchain-Anchored AI Integrity Verification Receipt", subtitle_style))
        elements.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor('#2563eb'), spaceAfter=15))

        status_text = str(data.get('status', 'VERIFIED'))

        # Certificate Meta Table
        meta_data = [
            [Paragraph("<b>Target Type:</b>", body_style), Paragraph(str(target_type), body_style)],
            [Paragraph("<b>Target Identifier:</b>", body_style), Paragraph(str(target_id), body_style)],
            [Paragraph("<b>Issued At:</b>", body_style), Paragraph(datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"), body_style)],
            [Paragraph("<b>Verification Status:</b>", body_style), Paragraph(f"<b>{status_text}</b>", body_style)],
        ]

        t_meta = Table(meta_data, colWidths=[140, 390])
        t_meta.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f8fafc')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#e2e8f0')),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(t_meta)
        elements.append(Spacer(1, 15))

        # Cryptographic Proof Details
        elements.append(Paragraph("Cryptographic Fingerprint & Blockchain Evidence", h2_style))
        
        sha_digest = str(data.get("sha256_hash") or data.get("audit_hash") or "N/A")
        tx_hash_val = str(data.get("tx_hash") or "N/A")
        block_val = str(data.get("block_number") or "N/A")
        contract_val = str(data.get("contract_address") or "N/A")

        crypto_data = [
            [Paragraph("<b>SHA-256 Digest:</b>", body_style), Paragraph(sha_digest, mono_style)],
            [Paragraph("<b>Blockchain TX:</b>", body_style), Paragraph(tx_hash_val, mono_style)],
            [Paragraph("<b>Block Number:</b>", body_style), Paragraph(block_val, body_style)],
            [Paragraph("<b>Smart Contract:</b>", body_style), Paragraph(contract_val, mono_style)],
        ]

        t_crypto = Table(crypto_data, colWidths=[140, 390])
        t_crypto.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f1f5f9')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(t_crypto)
        elements.append(Spacer(1, 15))

        # Payload / Input Features
        if "details" in data and data["details"]:
            elements.append(Paragraph("Audit Record Metadata", h2_style))
            details_text = str(data["details"])[:800]
            elements.append(Paragraph(details_text, mono_style))

        elements.append(Spacer(1, 20))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor('#cbd5e1'), spaceAfter=10))
        
        disclaimer = (
            "<b>Notice:</b> This certificate attests that the cryptographic fingerprint of the referenced artifact "
            "matches an immutable state record anchored on the EVM blockchain. It proves version authenticity and non-tampering. "
            "Blockchain verification does not prove AI prediction accuracy, fairness, safety, or real-world execution correctness."
        )
        elements.append(Paragraph(disclaimer, ParagraphStyle('Disclaimer', parent=styles['Italic'], fontSize=8, leading=11, textColor=colors.HexColor('#64748b'))))

        doc.build(elements)
        return str(output_path)


    @staticmethod
    def generate_verification_pdf(
        verification_log: Any,
        model_name: str,
        contract_address: str = None,
        tx_hash: str = None,
        block_number: int = None,
    ) -> str:
        """
        Generates a downloadable PDF Integrity Verification Report from an actual
        VerificationLog record. Never invents missing values or secrets.
        """
        os.makedirs(settings.REPORTS_DIR, exist_ok=True)
        timestamp_sec = int(datetime.now(timezone.utc).timestamp())
        filename = f"ModelProof_Verification_Report_{verification_log.id}_{timestamp_sec}.pdf"
        output_path = Path(settings.REPORTS_DIR) / filename

        doc = SimpleDocTemplate(
            str(output_path),
            pagesize=letter,
            rightMargin=40,
            leftMargin=40,
            topMargin=40,
            bottomMargin=40,
        )

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "VerifyTitle",
            parent=styles["Heading1"],
            fontSize=20,
            leading=24,
            textColor=colors.HexColor("#172C49"),
            spaceAfter=4,
        )
        subtitle_style = ParagraphStyle(
            "VerifySubtitle",
            parent=styles["Normal"],
            fontSize=10,
            leading=14,
            textColor=colors.HexColor("#64748B"),
            spaceAfter=14,
        )
        h2_style = ParagraphStyle(
            "VerifyH2",
            parent=styles["Heading2"],
            fontSize=13,
            leading=17,
            textColor=colors.HexColor("#253449"),
            spaceBefore=12,
            spaceAfter=6,
        )
        body_style = ParagraphStyle(
            "VerifyBody",
            parent=styles["Normal"],
            fontSize=10,
            leading=14,
            textColor=colors.HexColor("#253449"),
        )
        mono_wrap_style = ParagraphStyle(
            "VerifyMonoWrap",
            parent=styles["Code"],
            fontSize=8,
            leading=11,
            textColor=colors.HexColor("#172C49"),
            wordWrap="CJK",
        )

        status_val = str(verification_log.status or "FAILED").upper()
        plain_explanations = {
            "VERIFIED": "The uploaded file matches the registered version. No changes were detected compared to the saved blockchain record.",
            "TAMPERED": "The uploaded file is different from the registered version. Its file fingerprint does not match the saved blockchain record.",
            "REVOKED": "This model version has been withdrawn and should not be used.",
            "NOT_FOUND": "No matching model record was found for this model ID and version.",
            "FAILED": "The system could not complete the integrity check (for example, the blockchain node was unreachable). This is not a successful verification.",
        }
        explanation_text = plain_explanations.get(
            status_val,
            str((verification_log.details or {}).get("explanation") or "Verification result recorded."),
        )

        checked_at = (
            verification_log.created_at.strftime("%Y-%m-%d %H:%M:%S UTC")
            if verification_log.created_at
            else "Not available"
        )

        elements = []
        elements.append(Paragraph("ModelProof — Integrity Verification Report", title_style))
        elements.append(
            Paragraph(
                f"Project: ModelProof | Check Type: {verification_log.verification_type}",
                subtitle_style,
            )
        )
        elements.append(
            HRFlowable(width="100%", thickness=2, color=colors.HexColor("#355C85"), spaceAfter=14)
        )

        summary_rows = [
            [Paragraph("<b>Verification Status</b>", body_style), Paragraph(f"<b>{status_val}</b>", body_style)],
            [Paragraph("<b>Model Name</b>", body_style), Paragraph(str(model_name or "Not available"), body_style)],
            [Paragraph("<b>Model ID</b>", body_style), Paragraph(str(verification_log.target_id), body_style)],
            [Paragraph("<b>Version</b>", body_style), Paragraph(str(verification_log.target_version or "Not available"), body_style)],
            [Paragraph("<b>Date / Time</b>", body_style), Paragraph(checked_at, body_style)],
            [Paragraph("<b>Result Explanation</b>", body_style), Paragraph(explanation_text, body_style)],
        ]
        t_summary = Table(summary_rows, colWidths=[145, 385])
        t_summary.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]))
        elements.append(t_summary)
        elements.append(Spacer(1, 12))

        elements.append(Paragraph("Cryptographic Fingerprints &amp; Blockchain Details", h2_style))
        uploaded_fp = str(verification_log.computed_hash or "Not available")
        registered_fp = str(verification_log.expected_hash or "Not available")
        contract_str = str(contract_address) if contract_address else "Not available"
        tx_str = str(tx_hash) if tx_hash else "Not available"
        block_str = f"#{block_number}" if block_number is not None else "Not available"

        crypto_rows = [
            [Paragraph("<b>Uploaded File Fingerprint (SHA-256)</b>", body_style), Paragraph(uploaded_fp, mono_wrap_style)],
            [Paragraph("<b>Registered Fingerprint (SHA-256)</b>", body_style), Paragraph(registered_fp, mono_wrap_style)],
            [Paragraph("<b>Smart Contract Address</b>", body_style), Paragraph(contract_str, mono_wrap_style)],
            [Paragraph("<b>Registration Transaction Hash</b>", body_style), Paragraph(tx_str, mono_wrap_style)],
            [Paragraph("<b>Registration Block Number</b>", body_style), Paragraph(block_str, body_style)],
        ]
        t_crypto = Table(crypto_rows, colWidths=[165, 365])
        t_crypto.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F3F5F8")),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]))
        elements.append(t_crypto)
        elements.append(Spacer(1, 16))
        elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#CBD5E1"), spaceAfter=8))
        elements.append(
            Paragraph(
                "<b>Important Notice:</b> Integrity verification checks file identity against the registered fingerprint. "
                "It does not prove model accuracy, fairness, safety, or real-world execution correctness.",
                ParagraphStyle("VerifyDisclaimer", parent=styles["Italic"], fontSize=8.5, leading=12, textColor=colors.HexColor("#64748B")),
            )
        )

        doc.build(elements)
        return str(output_path)
