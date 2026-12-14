import React, { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  ExternalLink,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { t } from '../data/i18n';
import { PROVIDER_PRESETS, testByokConnection } from '../engine/byokClient';
import { BYOKConfig, Locale } from '../types/fashion';

interface AgentHubViewProps {
  config: BYOKConfig;
  locale: Locale;
  onSaveConfig: (next: BYOKConfig) => void;
}

const PROTOCOL_EXAMPLE = `POST https://your-agent-endpoint.example/fashion-talk
Content-Type: application/json

// Request sent by Fashion Talk browser client:
{
  "protocol": "fashion-talk/v1",
  "utterance": "雨夜墨青色新中式解构风衣，立领加做旧金属拉链",
  "locale": "zh",
  "previousDna": { ... }
}

// Expected JSON response from your Agent:
{
  "title": "雨夜墨青 · 金属解构立领风衣",
  "titleEn": "Rain-Night Ink-Teal Zip Trench",
  "directorReply": "已加入做旧金属拉链与立领结构…",
  "diffSummary": ["工艺 + 做旧金属拉链"],
  "generatedImageUrl": "https://... (optional)",
  "dna": { "category": "trench", "silhouette": "oversized", ... }
}`;

export const AgentHubView: React.FC<AgentHubViewProps> = ({
  config,
  locale,
  onSaveConfig,
}) => {
  const copy = t(locale);
  const [draft, setDraft] = useState<BYOKConfig>(config);
  const [savedFlag, setSavedFlag] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const applyPreset = (presetId: string) => {
    const preset = PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft((prev) => ({
      ...prev,
      provider: preset.provider,
      baseUrl: preset.baseUrl || prev.baseUrl,
      chatModel: preset.chatModel,
      imageModel: preset.imageModel,
    }));
    setTestResult(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig(draft);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    onSaveConfig(draft);
    const res = await testByokConnection(draft, locale);
    setTestResult(res);
    setTesting(false);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-16 space-y-6 animate-page-enter">
      {/* Header */}
      <div className="pb-5 border-b border-[#DED8CC] space-y-2">
        <p className="font-mono-tech text-[11px] tracking-[0.18em] text-[#C83E2B] uppercase">
          {copy.agentTitle}
        </p>
        <p className="text-xs sm:text-sm text-[#4A4740] leading-relaxed max-w-3xl">
          {copy.agentSub}
        </p>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-950/6 border border-emerald-800/25 text-emerald-950 text-xs">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{copy.privacyBadge}</span>
        </div>
      </div>

      {/* Quick Provider Presets Grid */}
      <div className="space-y-2.5">
        <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[#5C5952]">
          {locale === 'zh' ? '1. 一键选择算力 / Agent 预设' : '1. Choose a Compute / Agent Preset'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PROVIDER_PRESETS.map((preset) => {
            const selected =
              draft.provider === preset.provider &&
              (preset.provider === 'local' ||
                preset.provider === 'custom-agent' ||
                preset.provider === 'gemini' ||
                draft.baseUrl === preset.baseUrl);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`text-left p-3.5 border transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                  selected
                    ? 'bg-[#141413] text-[#F6F3EC] border-[#141413] shadow-[4px_4px_0px_#C83E2B]'
                    : 'bg-[#FCFBF8] text-[#141413] border-[#DED8CC] hover:border-[#141413]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`font-mono-tech text-[9.5px] px-1.5 py-0.5 ${
                        selected ? 'bg-[#C83E2B] text-white' : 'bg-[#EFEAE0] text-[#4A4740]'
                      }`}
                    >
                      {preset.badge}
                    </span>
                    {preset.keyUrl && (
                      <a
                        href={preset.keyUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="opacity-70 hover:opacity-100"
                        title="Get API Key"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <div className="font-semibold text-xs mt-2">
                    {locale === 'zh' ? preset.nameZh : preset.name}
                  </div>
                </div>
                <p
                  className={`text-[11px] leading-relaxed ${
                    selected ? 'text-[#D6D1C6]' : 'text-[#6D685E]'
                  }`}
                >
                  {locale === 'zh' ? preset.noteZh : preset.noteEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Config Form */}
      <form
        onSubmit={handleSave}
        className="bg-[#FCFBF8] border border-[#141413] p-5 sm:p-6 space-y-5 shadow-[5px_5px_0px_#DED8CC]"
      >
        <div className="flex items-center justify-between border-b border-[#EDE8DC] pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#C83E2B]" />
            <h2 className="font-editorial text-xl font-bold text-[#141413]">
              {locale === 'zh' ? '2. 引擎与设计师署名配置' : '2. Connection & Designer Identity'}
            </h2>
          </div>
          <span className="font-mono-tech text-[11px] uppercase px-2 py-0.5 bg-[#EFEAE0] text-[#141413]">
            {draft.provider}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Author Handle */}
          <div>
            <label className="block font-mono-tech text-[11px] uppercase text-[#5C5952] mb-1">
              {locale === 'zh' ? '你的设计师署名（印在海报与广场作品上）' : 'Your Designer Handle (Printed on Posters)'}
            </label>
            <input
              type="text"
              value={draft.authorHandle}
              onChange={(e) => setDraft({ ...draft, authorHandle: e.target.value })}
              placeholder="@your_handle"
              className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DED8CC] focus:border-[#141413] text-sm focus:outline-none"
            />
          </div>

          {draft.provider === 'local' && (
            <div className="bg-[#EFEAE0]/70 p-3 border border-[#DED8CC] text-xs text-[#3E3B35] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C83E2B] shrink-0" />
              <span>
                {locale === 'zh'
                  ? '当前处于零 Key 本地模式，无需 API Key 即可完整使用语音设计、实时廓形草图与海报导出。'
                  : 'Zero-Key mode is active. Voice design, live couture sketches, and poster exports work with no API key.'}
              </span>
            </div>
          )}

          {(draft.provider === 'gemini' || draft.provider === 'openai-compatible') && (
            <div>
              <label className="block font-mono-tech text-[11px] uppercase text-[#5C5952] mb-1">
                API Key (Local Browser Only)
              </label>
              <input
                type="password"
                value={draft.apiKey}
                onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                placeholder={draft.provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DED8CC] focus:border-[#141413] text-sm font-mono-tech focus:outline-none"
              />
            </div>
          )}

          {draft.provider === 'openai-compatible' && (
            <div>
              <label className="block font-mono-tech text-[11px] uppercase text-[#5C5952] mb-1">
                API Base URL
              </label>
              <input
                type="url"
                value={draft.baseUrl}
                onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                placeholder="https://api.openai.com/v1"
                className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DED8CC] focus:border-[#141413] text-sm font-mono-tech focus:outline-none"
              />
            </div>
          )}

          {(draft.provider === 'gemini' || draft.provider === 'openai-compatible') && (
            <>
              <div>
                <label className="block font-mono-tech text-[11px] uppercase text-[#5C5952] mb-1">
                  {locale === 'zh' ? '对话 / 时尚总监模型 (Chat Model)' : 'Fashion Director Chat Model'}
                </label>
                <input
                  type="text"
                  value={draft.chatModel}
                  onChange={(e) => setDraft({ ...draft, chatModel: e.target.value })}
                  placeholder="gemini-2.5-flash / deepseek-chat / gpt-4o-mini"
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DED8CC] focus:border-[#141413] text-sm font-mono-tech focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-mono-tech text-[11px] uppercase text-[#5C5952] mb-1">
                  {locale === 'zh' ? '可选生图模型 (Image Model)' : 'Optional Image Model'}
                </label>
                <input
                  type="text"
                  value={draft.imageModel}
                  onChange={(e) => setDraft({ ...draft, imageModel: e.target.value })}
                  placeholder="imagen-3.0-generate-002 / black-forest-labs/FLUX.1-schnell"
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DED8CC] focus:border-[#141413] text-sm font-mono-tech focus:outline-none"
                />
              </div>
            </>
          )}

          {draft.provider === 'custom-agent' && (
            <>
              <div className="md:col-span-2">
                <label className="block font-mono-tech text-[11px] uppercase text-[#5C5952] mb-1">
                  Custom Agent Webhook URL (CORS enabled)
                </label>
                <input
                  type="url"
                  value={draft.customAgentUrl}
                  onChange={(e) => setDraft({ ...draft, customAgentUrl: e.target.value })}
                  placeholder="https://your-agent.example.com/api/fashion-talk"
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DED8CC] focus:border-[#141413] text-sm font-mono-tech focus:outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-mono-tech text-[11px] uppercase text-[#5C5952] mb-1">
                  Optional Custom Headers JSON
                </label>
                <input
                  type="text"
                  value={draft.customAgentHeaders}
                  onChange={(e) => setDraft({ ...draft, customAgentHeaders: e.target.value })}
                  placeholder='{"Authorization": "Bearer your-token"}'
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DED8CC] focus:border-[#141413] text-sm font-mono-tech focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        {/* Test feedback */}
        {testResult && (
          <div
            className={`p-3 border text-xs flex items-start gap-2 ${
              testResult.ok
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-red-50 border-red-300 text-red-950'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            )}
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            className="px-5 py-2.5 bg-[#141413] hover:bg-[#C83E2B] text-[#F6F3EC] text-xs font-medium transition-colors cursor-pointer"
          >
            {savedFlag ? (locale === 'zh' ? '已保存到本地浏览器 ✓' : 'Saved locally ✓') : copy.saveConfig}
          </button>
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="px-4 py-2.5 bg-[#EFEAE0] hover:bg-[#DED8CC] text-[#141413] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{testing ? copy.testing : copy.testConnection}</span>
          </button>
        </div>
      </form>

      {/* Open Agent Protocol Card for Developers & Builders */}
      <section className="bg-[#141413] text-[#F6F3EC] p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 text-[#C83E2B]">
          <Code2 className="w-4 h-4" />
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em]">
            OPEN FASHION-TALK AGENT PROTOCOL (v1)
          </span>
        </div>
        <p className="text-xs text-[#CFCAC0] leading-relaxed">
          {locale === 'zh'
            ? '如果你有自己的时尚设计 Agent、ComfyUI 工作流、Coze/Dify Bot 或 MCP 桥接服务，只需实现下面这个极简 JSON 接口，即可把你的算力和审美直接接入 Fashion Talk 语音工坊与杂志海报宣发流！'
            : 'Have your own fashion agent, ComfyUI workflow, or Dify/LangGraph bot? Implement this minimal JSON contract to plug your own compute directly into Fashion Talk’s voice studio and editorial poster pipeline.'}
        </p>
        <pre className="p-3.5 bg-[#0C0C0B] border border-[#2D2C29] text-[11px] font-mono-tech text-[#EAE4D7] overflow-x-auto leading-relaxed">
          {PROTOCOL_EXAMPLE}
        </pre>
      </section>
    </div>
  );
};
