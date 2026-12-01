import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { AppLanguage, RuralVillage, SeverityLevel } from '../types/disaster';

interface BroadcastAlertModalProps {
  isOpen: boolean;
  village: RuralVillage;
  language?: AppLanguage;
  onClose: () => void;
  onPublish: (payload: {
    title: string;
    tamilTitle?: string;
    zoneName: string;
    severity: SeverityLevel;
    message: string;
    tamilMessage?: string;
  }) => void;
}

export const BroadcastAlertModal: React.FC<BroadcastAlertModalProps> = ({
  isOpen,
  village,
  language = 'en',
  onClose,
  onPublish,
}) => {
  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [zoneName, setZoneName] = useState(village.riskZones[0]?.name || village.name);
  const [severity, setSeverity] = useState<SeverityLevel>('Critical');
  const [message, setMessage] = useState('');
  const [tamilMessage, setTamilMessage] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    onPublish({
      title: title.trim(),
      tamilTitle: tamilTitle.trim() || `அவசர எச்சரிக்கை: ${title.trim()}`,
      zoneName,
      severity,
      message: message.trim(),
      tamilMessage: tamilMessage.trim() || `${zoneName}: ${message.trim()}`,
    });
    setTitle('');
    setTamilTitle('');
    setMessage('');
    setTamilMessage('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="broadcast-modal-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden tp-card-3d">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
            <h2 id="broadcast-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Broadcast Rural Emergency Alert
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Target Region: <span className="font-medium text-slate-900 dark:text-slate-100">{village.name}</span> · {village.region}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Affected Sector / Zone</label>
              <select
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                {village.riskZones.map((z) => (
                  <option key={z.id} value={z.name}>
                    {z.name}
                  </option>
                ))}
                <option value={village.name}>{village.name} (Village-Wide)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Severity Level</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Moderate">Moderate</option>
                <option value="Advisory">Advisory</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {language === 'ta' ? 'எச்சரிக்கை தலைப்பு (English)' : 'Alert Headline (English)'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Flash surge approaching East Embankment households"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tamil Headline (தமிழ் தலைப்பு — Optional)
            </label>
            <input
              type="text"
              value={tamilTitle}
              onChange={(e) => setTamilTitle(e.target.value)}
              placeholder="எ.கா: கரையோர குடும்பங்கள் உடனடியாக வெளியேறவும்"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Operational Instructions (English)
            </label>
            <textarea
              required
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Specify evacuation instructions, safe route guidance, and rescue support needed..."
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Tamil Notification Instructions (தமிழ் அறிவுறுத்தல் — Optional)
            </label>
            <textarea
              rows={2}
              value={tamilMessage}
              onChange={(e) => setTamilMessage(e.target.value)}
              placeholder="பாதுகாப்பான முகாமிற்குச் செல்லவும்..."
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              {language === 'ta' ? 'ரத்து செய்' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 cursor-pointer"
            >
              {language === 'ta' ? 'அவசர எச்சரிக்கை வெளியிடு' : 'Publish Emergency Alert'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
