import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Globe,
  IndianRupee,
  Mail,
  MessageSquare,
  ShieldCheck,
  Type,
  UserSquare2,
  Wifi,
} from 'lucide-react';
import type {
  BuiltPayloadResult,
  QrPayloadKind,
  QrPayloadState,
  WifiEncryption,
} from '../types/barcode';

interface QrPayloadFormProps {
  payload: QrPayloadState;
  built: BuiltPayloadResult;
  onChange: (next: QrPayloadState) => void;
}

const PAYLOAD_TYPES: ReadonlyArray<{
  kind: QrPayloadKind;
  label: string;
  icon: typeof Globe;
}> = [
  { kind: 'url', label: 'URL', icon: Globe },
  { kind: 'wifi', label: 'Wi-Fi', icon: Wifi },
  { kind: 'vcard', label: 'vCard', icon: UserSquare2 },
  { kind: 'upi', label: 'UPI', icon: IndianRupee },
  { kind: 'email', label: 'Email', icon: Mail },
  { kind: 'sms', label: 'SMS', icon: MessageSquare },
  { kind: 'text', label: 'Text', icon: Type },
];

const inputClass =
  'w-full min-w-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70 focus:border-[var(--border-rule)] focus:outline-none';

const labelClass =
  'block font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase mb-1';

export function QrPayloadForm({ payload, built, onChange }: QrPayloadFormProps) {
  const [showRaw, setShowRaw] = useState(false);

  const setKind = (kind: QrPayloadKind) => {
    onChange({ ...payload, kind });
  };

  return (
    <section className="border-b border-[var(--border-rule)] p-3.5 sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-mono text-[11px] font-bold tracking-[0.09em] text-[var(--ink-primary)] uppercase">
          01 / Payload
        </h2>
        <span className="tnum font-mono text-[11px] text-[var(--ink-secondary)]">
          {built.byteLength} bytes
        </span>
      </div>

      {/* 7-Type Segmented Grid */}
      <div
        role="tablist"
        aria-label="QR payload type"
        className="mb-3.5 grid grid-cols-4 gap-1 sm:grid-cols-7"
      >
        {PAYLOAD_TYPES.map((item) => {
          const Icon = item.icon;
          const active = payload.kind === item.kind;
          return (
            <button
              key={item.kind}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`payload-kind-${item.kind}`}
              onClick={() => setKind(item.kind)}
              className={`swiss-btn flex cursor-pointer flex-col items-center justify-center gap-1 border px-1.5 py-2 font-mono text-[10px] font-bold uppercase ${
                active
                  ? 'border-[var(--border-rule)] bg-[var(--ink-primary)] text-[var(--bg-canvas)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface-1)] text-[var(--ink-secondary)] hover:border-[var(--border-rule)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Static Forever vs Dynamic Redirect Trap Alert */}
      <div
        data-testid="payload-trap-banner"
        className={`mb-3.5 border-l-4 px-3 py-2 text-xs ${
          built.trapReport.isDynamicTrap
            ? 'border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
            : 'border-[var(--status-ok)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]'
        }`}
      >
        <div className="flex items-start gap-2">
          {built.trapReport.isDynamicTrap ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-bold tracking-[0.04em] uppercase">
              {built.trapReport.label}
              {built.trapReport.matchedDomain ? ` (${built.trapReport.matchedDomain})` : ''}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-primary)]">
              {built.trapReport.reason}
            </p>
            {built.trapReport.isDynamicTrap && (
              <p className="mt-1 font-mono text-[10px] font-bold text-[var(--status-danger)]">
                Fix: {built.trapReport.recommendation}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Structured Fields by Payload Type */}
      {payload.kind === 'url' && (
        <div className="space-y-2.5">
          <div>
            <label htmlFor="qr-url-input" className={labelClass}>
              Direct Destination URL (Zero Redirect Proxy)
            </label>
            <input
              id="qr-url-input"
              data-testid="qr-url-input"
              type="url"
              value={payload.url.url}
              onChange={(event) =>
                onChange({ ...payload, url: { url: event.target.value } })
              }
              placeholder="https://example.org/menu"
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>
      )}

      {payload.kind === 'wifi' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="qr-wifi-ssid" className={labelClass}>
              Network Name (SSID)
            </label>
            <input
              id="qr-wifi-ssid"
              data-testid="qr-wifi-ssid"
              type="text"
              value={payload.wifi.ssid}
              onChange={(event) =>
                onChange({
                  ...payload,
                  wifi: { ...payload.wifi, ssid: event.target.value },
                })
              }
              placeholder="Studio-Guest-5G"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="qr-wifi-enc" className={labelClass}>
              Security
            </label>
            <select
              id="qr-wifi-enc"
              value={payload.wifi.encryption}
              onChange={(event) =>
                onChange({
                  ...payload,
                  wifi: {
                    ...payload.wifi,
                    encryption: event.target.value as WifiEncryption,
                  },
                })
              }
              className={inputClass}
            >
              <option value="WPA">WPA / WPA2 / WPA3</option>
              <option value="WEP">WEP (Legacy)</option>
              <option value="nopass">Open (No Password)</option>
            </select>
          </div>
          {payload.wifi.encryption !== 'nopass' && (
            <div className="sm:col-span-2">
              <label htmlFor="qr-wifi-pass" className={labelClass}>
                Password
              </label>
              <input
                id="qr-wifi-pass"
                data-testid="qr-wifi-password"
                type="text"
                value={payload.wifi.password}
                onChange={(event) =>
                  onChange({
                    ...payload,
                    wifi: { ...payload.wifi, password: event.target.value },
                  })
                }
                placeholder="Enter Wi-Fi passphrase"
                className={`${inputClass} font-mono`}
              />
            </div>
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-secondary)] sm:col-span-2">
            <input
              type="checkbox"
              checked={payload.wifi.hidden}
              onChange={(event) =>
                onChange({
                  ...payload,
                  wifi: { ...payload.wifi, hidden: event.target.checked },
                })
              }
              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
            />
            <span>Hidden SSID broadcast</span>
          </label>
        </div>
      )}

      {payload.kind === 'vcard' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="vc-first" className={labelClass}>
              First Name
            </label>
            <input
              id="vc-first"
              type="text"
              value={payload.vcard.firstName}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, firstName: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="vc-last" className={labelClass}>
              Last Name
            </label>
            <input
              id="vc-last"
              type="text"
              value={payload.vcard.lastName}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, lastName: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="vc-org" className={labelClass}>
              Organization
            </label>
            <input
              id="vc-org"
              type="text"
              value={payload.vcard.organization}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, organization: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="vc-title" className={labelClass}>
              Role / Title
            </label>
            <input
              id="vc-title"
              type="text"
              value={payload.vcard.title}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, title: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="vc-phone" className={labelClass}>
              Phone
            </label>
            <input
              id="vc-phone"
              type="tel"
              value={payload.vcard.phone}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, phone: event.target.value },
                })
              }
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="vc-email" className={labelClass}>
              Email
            </label>
            <input
              id="vc-email"
              type="email"
              value={payload.vcard.email}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, email: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="vc-web" className={labelClass}>
              Website
            </label>
            <input
              id="vc-web"
              type="url"
              value={payload.vcard.website}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, website: event.target.value },
                })
              }
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="vc-city" className={labelClass}>
              City
            </label>
            <input
              id="vc-city"
              type="text"
              value={payload.vcard.city}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, city: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="vc-country" className={labelClass}>
              Country
            </label>
            <input
              id="vc-country"
              type="text"
              value={payload.vcard.country}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, country: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="vc-note" className={labelClass}>
              Note
            </label>
            <input
              id="vc-note"
              type="text"
              value={payload.vcard.note}
              onChange={(event) =>
                onChange({
                  ...payload,
                  vcard: { ...payload.vcard, note: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
        </div>
      )}

      {payload.kind === 'upi' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="upi-pa" className={labelClass}>
              UPI VPA Handle (pa)
            </label>
            <input
              id="upi-pa"
              type="text"
              value={payload.upi.pa}
              onChange={(event) =>
                onChange({
                  ...payload,
                  upi: { ...payload.upi, pa: event.target.value },
                })
              }
              placeholder="merchant@bank"
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="upi-pn" className={labelClass}>
              Payee Name (pn)
            </label>
            <input
              id="upi-pn"
              type="text"
              value={payload.upi.pn}
              onChange={(event) =>
                onChange({
                  ...payload,
                  upi: { ...payload.upi, pn: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="upi-am" className={labelClass}>
              Amount (Optional INR)
            </label>
            <input
              id="upi-am"
              type="text"
              inputMode="decimal"
              value={payload.upi.am}
              onChange={(event) =>
                onChange({
                  ...payload,
                  upi: { ...payload.upi, am: event.target.value },
                })
              }
              placeholder="480.00"
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="upi-tn" className={labelClass}>
              Transaction Note (tn)
            </label>
            <input
              id="upi-tn"
              type="text"
              value={payload.upi.tn}
              onChange={(event) =>
                onChange({
                  ...payload,
                  upi: { ...payload.upi, tn: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
        </div>
      )}

      {payload.kind === 'email' && (
        <div className="space-y-2.5">
          <div>
            <label htmlFor="em-to" className={labelClass}>
              Recipient Email
            </label>
            <input
              id="em-to"
              type="email"
              value={payload.email.to}
              onChange={(event) =>
                onChange({
                  ...payload,
                  email: { ...payload.email, to: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="em-sub" className={labelClass}>
              Subject
            </label>
            <input
              id="em-sub"
              type="text"
              value={payload.email.subject}
              onChange={(event) =>
                onChange({
                  ...payload,
                  email: { ...payload.email, subject: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="em-body" className={labelClass}>
              Message Body
            </label>
            <textarea
              id="em-body"
              rows={2}
              value={payload.email.body}
              onChange={(event) =>
                onChange({
                  ...payload,
                  email: { ...payload.email, body: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
        </div>
      )}

      {payload.kind === 'sms' && (
        <div className="space-y-2.5">
          <div>
            <label htmlFor="sms-phone" className={labelClass}>
              Phone Number
            </label>
            <input
              id="sms-phone"
              type="tel"
              value={payload.sms.phone}
              onChange={(event) =>
                onChange({
                  ...payload,
                  sms: { ...payload.sms, phone: event.target.value },
                })
              }
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="sms-msg" className={labelClass}>
              SMS Message
            </label>
            <textarea
              id="sms-msg"
              rows={2}
              value={payload.sms.message}
              onChange={(event) =>
                onChange({
                  ...payload,
                  sms: { ...payload.sms, message: event.target.value },
                })
              }
              className={inputClass}
            />
          </div>
        </div>
      )}

      {payload.kind === 'text' && (
        <div className="space-y-2.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              checked={payload.text.useGeo}
              onChange={(event) =>
                onChange({
                  ...payload,
                  text: { ...payload.text, useGeo: event.target.checked },
                })
              }
              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
            />
            <span>Encode as Geo-Coordinates (`geo:lat,lng`)</span>
          </label>
          {payload.text.useGeo ? (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="geo-lat" className={labelClass}>
                  Latitude
                </label>
                <input
                  id="geo-lat"
                  type="text"
                  value={payload.text.geoLat}
                  onChange={(event) =>
                    onChange({
                      ...payload,
                      text: { ...payload.text, geoLat: event.target.value },
                    })
                  }
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="geo-lng" className={labelClass}>
                  Longitude
                </label>
                <input
                  id="geo-lng"
                  type="text"
                  value={payload.text.geoLng}
                  onChange={(event) =>
                    onChange({
                      ...payload,
                      text: { ...payload.text, geoLng: event.target.value },
                    })
                  }
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="plain-text" className={labelClass}>
                Plain UTF-8 Text
              </label>
              <textarea
                id="plain-text"
                rows={3}
                value={payload.text.text}
                onChange={(event) =>
                  onChange({
                    ...payload,
                    text: { ...payload.text, text: event.target.value },
                  })
                }
                className={`${inputClass} font-mono`}
              />
            </div>
          )}
        </div>
      )}

      {/* Validation Errors & Warnings */}
      {built.errors.length > 0 && (
        <div
          role="alert"
          className="mt-3 border border-[var(--status-danger)] bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger)]"
        >
          {built.errors.map((err) => (
            <p key={err} className="font-mono text-[11px]">
              {err}
            </p>
          ))}
        </div>
      )}

      {built.warnings.length > 0 && (
        <div className="mt-2.5 border border-[var(--status-warn)] bg-[var(--status-warn-bg)] px-3 py-2 text-xs text-[var(--status-warn)]">
          {built.warnings.map((warn) => (
            <p key={warn} className="font-mono text-[11px]">
              {warn}
            </p>
          ))}
        </div>
      )}

      {/* Collapsible Raw Encoded String Inspector */}
      <div className="mt-3 border-t border-[var(--border-hairline)] pt-2.5">
        <button
          type="button"
          onClick={() => setShowRaw((prev) => !prev)}
          className="flex w-full cursor-pointer items-center justify-between font-mono text-[10px] font-bold tracking-[0.06em] text-[var(--ink-secondary)] uppercase hover:text-[var(--ink-primary)]"
        >
          <span>Raw Encoded String Preview</span>
          {showRaw ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
        {showRaw && (
          <pre className="mt-2 max-h-28 overflow-auto border border-[var(--border-hairline)] bg-[var(--bg-surface-1)] p-2 font-mono text-[11px] break-all whitespace-pre-wrap text-[var(--ink-primary)]">
            {built.rawText || '(empty payload)'}
          </pre>
        )}
      </div>
    </section>
  );
}
