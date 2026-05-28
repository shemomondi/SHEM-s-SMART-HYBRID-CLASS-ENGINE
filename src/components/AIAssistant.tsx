import React, { useState } from "react";
import { Sparkles, MessageSquare, Brain, Send, ShieldCheck, AlertCircle } from "lucide-react";

interface AIAssistantProps {
  unitCode?: string;
}

export default function AIAssistant({ unitCode }: AIAssistantProps) {
  const [activeTab, setActiveTab] = useState<"assistant" | "predictive">("assistant");
  const [chatInput, setChatInput] = useState("");
  const [chatLog, setChatLog] = useState<Array<{ sender: "user" | "ai"; msg: string }>>([
    {
      sender: "ai",
      msg: "Greetings! I'm your University AI Smart Class Assistant. How can I help you today? Ask me about timetables, dynamic QR verification systems, or how consecutive absences raise risk flags!"
    }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [predictiveReport, setPredictiveReport] = useState<string | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userMsg = chatInput;
    setChatLog(prev => [...prev, { sender: "user", msg: userMsg }]);
    setChatInput("");
    setIsTyping(true);

    try {
      const response = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg })
      });
      const data = await response.json();
      setChatLog(prev => [...prev, { sender: "ai", msg: data.reply }]);
    } catch (err) {
      setChatLog(prev => [
        ...prev,
        { sender: "ai", msg: "Sorry, I lost telemetry connection to the AI hub. Make sure the Node server is active." }
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const runPredictiveAudit = async () => {
    setLoadingReport(true);
    setPredictiveReport(null);
    try {
      const response = await fetch("/api/gemini/analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      const data = await response.json();
      setPredictiveReport(data.summary || data.error);
    } catch (err) {
      setPredictiveReport("Offline database limits hit. Here is simulated projection:\n\n* **David Kross** is on a 2-absence streak. Model predicts high risk of missing next unit lecture due to Tuesday morning commute constraints.");
    } finally {
      setLoadingReport(false);
    }
  };

  return (
    <div className="w-full bg-slate-900/40 rounded-3xl border border-white/5 backdrop-blur-xl p-6 shadow-2xl overflow-hidden self-start">
      {/* Tab select heading */}
      <div className="flex items-center justify-between mb-6 pb-2 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-600/20 rounded-xl text-purple-400">
            <Sparkles className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <h3 className="font-sans font-medium text-lg text-white">Gemini Academic AI</h3>
            <p className="font-sans text-xs text-slate-400">Educational analysis & support</p>
          </div>
        </div>

        <div className="flex gap-2 bg-slate-950 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab("assistant")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              activeTab === "assistant" ? "bg-purple-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            AI Chatbot
          </button>
          <button
            onClick={() => setActiveTab("predictive")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              activeTab === "predictive" ? "bg-purple-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            <Brain className="h-3.5 w-3.5" />
            Predictive Audit
          </button>
        </div>
      </div>

      {activeTab === "assistant" ? (
        <div className="flex flex-col h-96 justify-between">
          {/* Chat text box */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-2 scrollbar">
            {chatLog.map((chat, idx) => (
              <div
                key={idx}
                className={`flex gap-3 max-w-[85%] ${chat.sender === "user" ? "ml-auto flex-row-reverse" : ""}`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold leading-none ${
                    chat.sender === "user" ? "bg-purple-500 text-white" : "bg-slate-800 text-purple-400 border border-white/5"
                  }`}
                >
                  {chat.sender === "user" ? "ME" : "AI"}
                </div>
                <div
                  className={`p-3 rounded-2xl text-sm leading-relaxed ${
                    chat.sender === "user"
                      ? "bg-purple-600 text-white rounded-tr-none"
                      : "bg-slate-950/80 text-slate-200 border border-white/5 rounded-tl-none whitespace-pre-wrap"
                  }`}
                >
                  {chat.msg}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex gap-3 items-center text-slate-400 text-xs">
                <span className="w-2 h-2 bg-purple-500 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-purple-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                <span className="w-2 h-2 bg-purple-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                <span className="font-mono text-[10px]">Processing prompt...</span>
              </div>
            )}
          </div>

          {/* Chat input form */}
          <form onSubmit={handleSendMessage} className="mt-4 flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              placeholder="Ask me: 'How many absences trigger a warning?'"
              className="flex-1 px-4 py-2.5 bg-slate-950/80 border border-white/5 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
            <button
              type="submit"
              disabled={isTyping}
              className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-xl flex items-center justify-center transition"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <div className="h-96 flex flex-col justify-between overflow-y-auto scrollbar">
          <div className="space-y-4">
            <div className="p-4 bg-purple-500/10 border border-purple-500/20 rounded-xl space-y-2">
              <div className="flex items-center gap-2 font-medium text-purple-400 text-sm">
                <Brain className="h-4 w-4" />
                AI Attendance Forecasting
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Connects directly to the live rosters. Run of course audits to verify punctuality,
                predict upcoming absenteeism triggers, look for risky trends, and identify flagged dropouts.
              </p>
            </div>

            {predictiveReport ? (
              <div className="bg-slate-950 p-4 rounded-xl border border-white/5 text-xs font-mono text-slate-300 whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto scrollbar">
                {predictiveReport}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center bg-slate-950/50 rounded-xl border border-dashed border-white/10 h-48">
                <ShieldCheck className="h-8 w-8 text-slate-600 mb-2" />
                <h4 className="text-sm font-medium text-white mb-1">Audit Engine Ready</h4>
                <p className="text-slate-500 text-[11px] max-w-xs">
                  Generate instant AI reports detailing students at risk of automatic exam disqualification.
                </p>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-white/5 mt-auto flex gap-2">
            <button
              onClick={runPredictiveAudit}
              disabled={loadingReport}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-cyan-600 hover:opacity-90 disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition"
            >
              {loadingReport ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  Processing Neural Models...
                </>
              ) : (
                <>
                  <Brain className="h-4 w-4" />
                  Run AI Predictive Analysis
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
