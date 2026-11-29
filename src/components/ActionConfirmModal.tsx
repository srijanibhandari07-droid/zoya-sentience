import React from 'react';
import {
  AlertCircle,
  AppWindow,
  AtSign,
  Check,
  ExternalLink,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  X,
} from 'lucide-react';
import { ZoyaActionRequest } from '../types/zoya';

interface ActionConfirmModalProps {
  action: ZoyaActionRequest | null;
  onResolve: (approved: boolean) => void;
}

export const ActionConfirmModal: React.FC<ActionConfirmModalProps> = ({ action, onResolve }) => {
  if (!action) return null;

  const renderIcon = () => {
    switch (action.type) {
      case 'make_call':
        return <Phone className="w-5 h-5" />;
      case 'send_sms':
        return <MessageSquare className="w-5 h-5" />;
      case 'send_whatsapp':
        return <MessageCircle className="w-5 h-5" />;
      case 'open_instagram':
        return <AtSign className="w-5 h-5" />;
      case 'send_email':
        return <Mail className="w-5 h-5" />;
      case 'open_app':
        return <AppWindow className="w-5 h-5" />;
      case 'open_url':
        return <ExternalLink className="w-5 h-5" />;
      default:
        return <AlertCircle className="w-5 h-5" />;
    }
  };

  const launchUrl = action.params?.launchUrl || action.params?.url;
  const messagePreview = action.params?.message ? String(action.params.message) : '';

  return (
    <div
      id="zoya-action-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        id="zoya-action-modal"
        className="w-full max-w-md p-6 rounded-2xl bg-[#0e0e18] border border-violet-500/30 shadow-2xl text-white space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-full bg-violet-600/20 text-violet-400 border border-violet-500/20">
            {renderIcon()}
          </div>
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-violet-400">
              Action Confirmation
            </span>
            <h3 className="text-base font-semibold text-white">{action.title}</h3>
          </div>
        </div>

        <p className="text-sm text-zinc-300 leading-relaxed">{action.description}</p>

        {messagePreview && (
          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-zinc-200 leading-relaxed">
            {messagePreview}
          </div>
        )}

        {Boolean(launchUrl) && (
          <div className="p-2.5 rounded-lg bg-black/40 border border-white/5 font-mono text-xs text-violet-300 truncate">
            {String(launchUrl)}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            id="zoya-action-cancel-btn"
            type="button"
            onClick={() => onResolve(false)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/5 border border-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            Decline
          </button>
          <button
            id="zoya-action-approve-btn"
            type="button"
            onClick={() => onResolve(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-600/30 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            Allow &amp; Open
          </button>
        </div>
      </div>
    </div>
  );
};
