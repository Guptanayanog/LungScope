import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  UploadCloud,
  Cpu,
  FileCheck2,
  Eye,
  Lock,
  Stethoscope,
  ChevronDown,
  ShieldAlert,
  Layers,
  Database,
  Server,
} from 'lucide-react';
import { SUPPORTED_FINDINGS } from '../../utils/constants';
import { MedicalDisclaimerBanner } from '../../components/CommonUI';

const FAQS = [
  {
    q: 'Does LungScope AI provide a confirmed medical diagnosis?',
    a: 'No. LungScope AI is strictly a research and clinical decision-support platform. Model predictions and scores are not confirmed diagnoses and must always be interpreted by a qualified healthcare professional.',
  },
  {
    q: 'What chest X-ray file formats are supported?',
    a: 'You can upload standard frontal chest radiographs in JPG, JPEG, PNG, or medical DICOM (.dcm) format. All uploads are validated for file signatures, dimensions, and suitability before analysis.',
  },
  {
    q: 'What happens if the AI model weights are not installed yet?',
    a: 'LungScope AI never fabricates predictions. If valid DenseNet121 weights are missing, the AI service reports MODEL_NOT_CONFIGURED and guides administrators through configuring trained NIH ChestX-ray14 or CheXpert weights.',
  },
  {
    q: 'How is my medical image privacy protected?',
    a: 'Uploaded images are stored in private non-public storage and streamed only through authenticated, role-verified endpoints. DICOM patient-identifying metadata is stripped from AI inference responses.',
  },
];

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-primary text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.16),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(37,99,235,0.22),transparent_50%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-accent">
              <span>LungScope AI</span>
              <span className="text-slate-400">•</span>
              <span>Chest Radiograph Decision Support</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1]">
              Smarter Chest Imaging.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-blue-400">
                AI-Powered Insights.
              </span>
            </h1>
            <p className="text-lg text-slate-300 max-w-2xl leading-relaxed">
              Explore AI-assisted chest X-ray analysis with visual explanations and organized medical reports.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/register" className="btn-primary px-6 py-3 text-base">
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-base font-semibold text-white hover:bg-white/10 transition"
              >
                Learn More
              </a>
            </div>
            <div className="pt-4 flex items-center gap-3 text-xs text-slate-400">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span>For medical research and decision support only. Not a standalone diagnostic tool.</span>
            </div>
          </div>

          {/* Right Architectural Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white/5 border border-white/15 p-6 backdrop-blur-md shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Analysis Pipeline
                </span>
                <span className="text-xs text-slate-300">DenseNet121 + Grad-CAM</span>
              </div>
              <div className="space-y-3">
                {[
                  { label: 'Input Validation', detail: 'JPG, PNG & DICOM signature + quality checks' },
                  { label: 'Multi-Label Scoring', detail: '14 thoracic findings evaluated independently' },
                  { label: 'Visual Explainability', detail: 'Adjustable Grad-CAM activation overlay' },
                  { label: 'Clinician Review & PDF', detail: 'Separate physician notes & structured export' },
                ].map((item, i) => (
                  <div key={item.label} className="flex items-start gap-3 rounded-xl bg-white/5 p-3">
                    <span className="w-6 h-6 rounded-lg bg-secondary/40 text-accent text-xs font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{item.label}</p>
                      <p className="text-xs text-slate-300">{item.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl font-bold text-primary">How It Works</h2>
          <p className="text-muted mt-3">
            A structured three-stage workflow connecting secure radiograph upload, Python deep learning inference,
            and clinical review.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: UploadCloud,
              title: '1. Upload & Validate',
              desc: 'Submit JPG, PNG, or DICOM chest radiographs with permission consent. File signatures, dimensions, and grayscale suitability are verified automatically.',
            },
            {
              icon: Cpu,
              title: '2. AI Inference & Grad-CAM',
              desc: 'Our FastAPI PyTorch DenseNet121 service computes multi-label finding scores and generates explanatory Grad-CAM activation heatmaps.',
            },
            {
              icon: FileCheck2,
              title: '3. Review & Export Report',
              desc: 'Inspect side-by-side overlays, track physician review notes, and download structured PDF reports with full disclaimers.',
            },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="card-medical p-6">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-secondary flex items-center justify-center mb-4">
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-ink">{step.title}</h3>
                <p className="text-sm text-muted mt-2 leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Features */}
      <section className="bg-white border-y border-slate-200/80 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-primary">Platform Capabilities</h2>
            <p className="text-muted mt-3">
              Built with medical safety, strict access control, and transparent AI engineering at its core.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: Eye, title: 'Grad-CAM Explainability', desc: 'Interactive opacity slider, side-by-side comparison, zoom, and full-screen inspection.' },
              { icon: Lock, title: 'Private Medical Storage', desc: 'Radiographs are never exposed publicly; streamed strictly via authenticated RBAC checks.' },
              { icon: Stethoscope, title: 'Physician Review Portal', desc: 'Verified doctors review assigned scans and record human interpretations separately from AI.' },
              { icon: FileCheck2, title: 'Structured PDF Reports', desc: 'Downloadable reports featuring scan metadata, scores, heatmaps, and mandatory disclaimers.' },
              { icon: Layers, title: 'DICOM Support', desc: 'Dedicated pydicom validation, VOI LUT windowing, and MONOCHROME1 handling.' },
              { icon: Server, title: 'Audit & Admin Controls', desc: 'Full audit trail, doctor verification workflow, and real-time AI health monitoring.' },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="rounded-2xl border border-slate-200 p-6 bg-surface/50">
                  <Icon className="w-6 h-6 text-secondary mb-3" />
                  <h3 className="text-base font-bold text-ink">{feat.title}</h3>
                  <p className="text-sm text-muted mt-1.5 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Supported Findings */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="text-3xl font-bold text-primary">14 Supported Radiographic Findings</h2>
            <p className="text-muted mt-2 max-w-2xl">
              Multi-label classification aligned with NIH ChestX-ray14 and CheXpert research benchmarks.
            </p>
          </div>
          <Link to="/about" className="text-sm font-semibold text-secondary hover:underline">
            Read AI Methodology &rarr;
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {SUPPORTED_FINDINGS.map((finding) => (
            <div key={finding.name} className="card-medical p-4 text-center">
              <p className="text-sm font-semibold text-ink">{finding.name}</p>
              <p className="text-[11px] text-muted mt-1">{finding.category}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Technology Section */}
      <section className="bg-primary text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-3xl font-bold">Decoupled Clinical-Grade Architecture</h2>
            <p className="text-slate-300 mt-3">
              Separated frontend, API gateway, database, and dedicated Python deep learning inference engine.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-6">
              <Layers className="w-6 h-6 text-accent mb-3" />
              <h3 className="font-bold text-lg">React + Tailwind SaaS UI</h3>
              <p className="text-sm text-slate-300 mt-2">
                Vite SPA with React Hook Form, Zod validation, Recharts analytics, and interactive radiograph viewers.
              </p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-6">
              <Database className="w-6 h-6 text-accent mb-3" />
              <h3 className="font-bold text-lg">Node.js + Express + MongoDB</h3>
              <p className="text-sm text-slate-300 mt-2">
                JWT &amp; HTTP-only refresh tokens, RBAC, Helmet security, PDFKit reporting, and full audit logging.
              </p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-6">
              <Cpu className="w-6 h-6 text-accent mb-3" />
              <h3 className="font-bold text-lg">FastAPI + PyTorch DenseNet121</h3>
              <p className="text-sm text-slate-300 mt-2">
                Isolated inference service with pydicom decoding, Grad-CAM explainability, and strict unconfigured-model safety.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Medical Safety Disclaimer & FAQ */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 space-y-14">
        <MedicalDisclaimerBanner />

        <div>
          <h2 className="text-2xl font-bold text-primary mb-6 text-center">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQS.map((item, idx) => (
              <div key={item.q} className="card-medical overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between gap-4"
                >
                  <span className="font-semibold text-ink text-sm sm:text-base">{item.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-muted shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-6 pb-5 text-sm text-muted leading-relaxed border-t border-slate-100 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
