import React, { useState } from 'react';
import {
  AppWindow,
  AtSign,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Send,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { actionController } from '../automation/ActionController';
import {
  SUPPORTED_APPS,
  buildCallUrl,
  buildEmailUrl,
  buildInstagramUrl,
  buildSmsUrl,
  buildWhatsAppUrl,
  launchUri,
  resolveAppLaunch,
} from '../automation/appLauncher';
import { ZoyaContact } from '../types/zoya';

interface ActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  contacts: ZoyaContact[];
}

type CommsChannel = 'call' | 'sms' | 'whatsapp' | 'instagram' | 'email';

export const ActionsModal: React.FC<ActionsModalProps> = ({ isOpen, onClose, contacts }) => {
  const [activeTab, setActiveTab] = useState<'comms' | 'apps' | 'contacts'>('comms');
  const [channel, setChannel] = useState<CommsChannel>('whatsapp');

  // Comms form state
  const [recipient, setRecipient] = useState('');
  const [message, setMessage] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Apps search state
  const [appQuery, setAppQuery] = useState('');

  // New contact form state
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactInsta, setContactInsta] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  if (!isOpen) return null;

  const showStatus = (text: string) => {
    setFeedback(text);
    window.setTimeout(() => setFeedback(null), 3000);
  };

  const handleApplyContact = (c: ZoyaContact) => {
    if (channel === 'instagram') {
      setRecipient(c.instagram ? `@${c.instagram}` : c.name);
    } else if (channel === 'email') {
      setRecipient(c.email || c.name);
    } else {
      setRecipient(c.phone || c.name);
    }
  };

  const handleLaunchComms = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = actionController.findContact(recipient);

    if (channel === 'call') {
      const phone = matched?.phone || recipient;
      if (!phone.trim()) return;
      launchUri(buildCallUrl(phone));
      showStatus(`Calling ${matched ? matched.name : phone}`);
      return;
    }

    if (channel === 'sms') {
      const phone = matched?.phone || recipient;
      launchUri(buildSmsUrl(phone, message));
      showStatus(`Opening SMS composer${matched ? ` for ${matched.name}` : ''}`);
      return;
    }

    if (channel === 'whatsapp') {
      const phone = matched?.phone || recipient;
      launchUri(buildWhatsAppUrl(phone, message));
      showStatus(`Opening WhatsApp${matched ? ` for ${matched.name}` : ''}`);
      return;
    }

    if (channel === 'instagram') {
      const handle = (matched?.instagram || recipient).replace(/^@+/, '').trim();
      if (message.trim() && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(message.trim()).catch(() => {});
      }
      const url = buildInstagramUrl(handle ? 'open_profile' : 'open_dm', handle);
      launchUri(url);
      showStatus(
        message.trim()
          ? 'Opened Instagram and copied DM text to clipboard'
          : `Opening Instagram${handle ? ` @${handle}` : ''}`
      );
      return;
    }

    if (channel === 'email') {
      const to = matched?.email || recipient.trim();
      if (!to) return;
      launchUri(buildEmailUrl(to, emailSubject, message));
      showStatus(`Opening email composer for ${to}`);
    }
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim()) return;
    actionController.saveContact({
      name: contactName,
      phone: contactPhone || undefined,
      instagram: contactInsta || undefined,
      email: contactEmail || undefined,
    });
    setContactName('');
    setContactPhone('');
    setContactInsta('');
    setContactEmail('');
    showStatus('Contact saved for voice & quick actions');
  };

  const filteredApps = SUPPORTED_APPS.filter((app) => {
    const q = appQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      app.name.toLowerCase().includes(q) ||
      app.aliases.some((a) => a.includes(q)) ||
      app.category.includes(q)
    );
  });

  return (
    <div
      id="zoya-actions-overlay"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        id="zoya-actions-modal"
        className="w-full max-w-lg rounded-2xl bg-[#0c0c14] border border-white/10 shadow-2xl text-white flex flex-col max-h-[85vh] overflow-hidden"
      >
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-violet-600/20 text-violet-400">
              <AppWindow className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Apps, Calls &amp; Messaging</h2>
              <p className="text-xs text-zinc-400">
                Launch apps, place calls, or message via SMS, WhatsApp &amp; Instagram
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Apps & Messaging"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-white/10 px-5 gap-4 text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('comms')}
            className={`py-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'comms'
                ? 'border-violet-500 text-white'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Calls &amp; Messages
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('apps')}
            className={`py-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'apps'
                ? 'border-violet-500 text-white'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Open Apps ({SUPPORTED_APPS.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('contacts')}
            className={`py-3 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'contacts'
                ? 'border-violet-500 text-white'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Contacts ({contacts.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {feedback && (
            <div className="px-3 py-2 rounded-xl bg-violet-600/20 border border-violet-500/30 text-xs text-violet-200">
              {feedback}
            </div>
          )}

          {activeTab === 'comms' && (
            <form onSubmit={handleLaunchComms} className="space-y-4">
              {/* Channel selector */}
              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    { id: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle },
                    { id: 'sms', label: 'SMS', Icon: MessageSquare },
                    { id: 'call', label: 'Call', Icon: Phone },
                    { id: 'instagram', label: 'Insta', Icon: AtSign },
                    { id: 'email', label: 'Email', Icon: Mail },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setChannel(id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-[11px] font-medium transition-colors cursor-pointer ${
                      channel === id
                        ? 'bg-violet-600/25 border-violet-500 text-white'
                        : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {/* Saved contact quick fill */}
              {contacts.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                    Quick Contacts
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {contacts.slice(0, 6).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleApplyContact(c)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-300 cursor-pointer"
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  {channel === 'instagram'
                    ? 'Instagram @username (leave blank for DM inbox)'
                    : channel === 'email'
                    ? 'Recipient email or saved contact'
                    : 'Phone number (with country code) or saved contact'}
                </label>
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder={
                    channel === 'instagram'
                      ? '@username'
                      : channel === 'email'
                      ? 'alex@example.com'
                      : '+1 555 019 2834'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-violet-500"
                />
              </div>

              {channel === 'email' && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">Subject</label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Quick update"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-violet-500"
                  />
                </div>
              )}

              {channel !== 'call' && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1.5">
                    {channel === 'instagram'
                      ? 'Message (copied to clipboard for quick paste)'
                      : 'Message'}
                  </label>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Hey! Just checking in..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-violet-500 resize-none"
                  />
                </div>
              )}

              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {channel === 'call'
                    ? 'Place Call'
                    : channel === 'sms'
                    ? 'Open SMS App'
                    : channel === 'whatsapp'
                    ? 'Send on WhatsApp'
                    : channel === 'instagram'
                    ? 'Open Instagram'
                    : 'Open Email App'}
                </span>
              </button>
            </form>
          )}

          {activeTab === 'apps' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={appQuery}
                  onChange={(e) => setAppQuery(e.target.value)}
                  placeholder="Search or enter any app / domain (e.g. Spotify, Uber, notion.so)"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                />
                {appQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      const resolved = resolveAppLaunch(appQuery);
                      launchUri(resolved.url);
                      showStatus(`Opening ${resolved.displayName}`);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
                  >
                    Open
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {filteredApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      launchUri(app.webUrl);
                      showStatus(`Opening ${app.name}`);
                    }}
                    className="p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-violet-500/40 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-medium text-white truncate">{app.name}</div>
                    <div className="text-[10px] text-zinc-500 capitalize mt-0.5">{app.category}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'contacts' && (
            <div className="space-y-4">
              <form
                onSubmit={handleSaveContact}
                className="p-3.5 rounded-xl bg-white/[0.02] border border-white/10 space-y-2.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <UserPlus className="w-3.5 h-3.5 text-violet-400" />
                  <span>Add Contact for Voice Commands</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Name (e.g. Mom)"
                    className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                  <input
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="Phone (+15551234567)"
                    className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                  <input
                    type="text"
                    value={contactInsta}
                    onChange={(e) => setContactInsta(e.target.value)}
                    placeholder="Instagram (@handle)"
                    className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="Email address"
                    className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Contact
                </button>
              </form>

              {contacts.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-6">
                  No contacts saved yet. Add contacts here or tell Zoya &ldquo;Save Alex&rsquo;s number as +1...&rdquo;.
                </p>
              ) : (
                <div className="space-y-2">
                  {contacts.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">{c.name}</div>
                        <div className="text-xs text-zinc-400 truncate">
                          {[
                            c.phone,
                            c.instagram ? `@${c.instagram}` : undefined,
                            c.email,
                          ]
                            .filter(Boolean)
                            .join(' · ') || 'No details'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => actionController.deleteContact(c.id)}
                        aria-label={`Delete ${c.name}`}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-white/5 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
