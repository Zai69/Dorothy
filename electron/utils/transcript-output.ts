import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

/**
 * Extrait le dernier message assistant texte depuis un transcript Claude Code (.jsonl).
 */
export function extractLastAssistantTextFromTranscript(transcriptPath: string, maxChars = 4000): string {
  if (!transcriptPath || !fs.existsSync(transcriptPath)) return '';
  try {
    const lines = fs.readFileSync(transcriptPath, 'utf8').split('\n').filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      let row: { type?: string; message?: { content?: Array<{ type?: string; text?: string }> } };
      try {
        row = JSON.parse(lines[i]!);
      } catch {
        continue;
      }
      if (row.type !== 'assistant' || !row.message?.content) continue;
      const parts = row.message.content
        .filter((c) => c.type === 'text' && c.text)
        .map((c) => String(c.text).trim())
        .filter(Boolean);
      if (parts.length) {
        return parts.join('\n').slice(0, maxChars);
      }
    }
  } catch {
    return '';
  }
  return '';
}

/**
 * Résout le chemin transcript pour une session Claude Code (best-effort).
 */
export function resolveClaudeTranscriptPath(sessionId?: string, projectPath?: string): string | null {
  const sid = String(sessionId || '').trim();
  if (!sid) return null;
  const claudeDir = path.join(os.homedir(), '.claude', 'projects');
  const candidates: string[] = [];

  if (projectPath) {
    const encoded = projectPath.replace(/\//g, '-');
    candidates.push(path.join(claudeDir, encoded, `${sid}.jsonl`));
    candidates.push(path.join(claudeDir, encoded.replace(/^-/, ''), `${sid}.jsonl`));
  }

  try {
    if (fs.existsSync(claudeDir)) {
      for (const dir of fs.readdirSync(claudeDir)) {
        candidates.push(path.join(claudeDir, dir, `${sid}.jsonl`));
      }
    }
  } catch {
    /* ignore */
  }

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function captureAgentOutputFromTranscript(agent: {
  currentSessionId?: string;
  projectPath?: string;
  worktreePath?: string;
}): string {
  const transcript = resolveClaudeTranscriptPath(
    agent.currentSessionId,
    agent.worktreePath || agent.projectPath,
  );
  if (!transcript) return '';
  return extractLastAssistantTextFromTranscript(transcript);
}
