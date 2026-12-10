import React, { useEffect, useRef } from 'react';
import { applyInlineMarkdownShortcuts, detectMarkdownBlockTrigger } from '../../engine/markdown';
import { BlockType } from '../../types/workspace';

interface RichEditableProps {
  blockId: string;
  html: string;
  placeholder?: string;
  className?: string;
  readOnly?: boolean;
  autoFocus?: boolean;
  onChange: (html: string) => void;
  onMarkdownTrigger?: (type: BlockType, remainingText: string, extraProps?: Record<string, any>) => void;
  onSlashTrigger?: (query: string, rect: DOMRect) => void;
  onSlashClose?: () => void;
  onEnterKey?: () => void;
  onBackspaceEmpty?: () => void;
  onKeyCommand?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  onNavigatePage?: (pageId: string) => void;
}

export const RichEditable: React.FC<RichEditableProps> = ({
  blockId,
  html,
  placeholder,
  className = '',
  readOnly = false,
  autoFocus = false,
  onChange,
  onMarkdownTrigger,
  onSlashTrigger,
  onSlashClose,
  onEnterKey,
  onBackspaceEmpty,
  onKeyCommand,
  onNavigatePage,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const lastHtmlRef = useRef<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (lastHtmlRef.current === null) {
      el.innerHTML = html;
      lastHtmlRef.current = html;
    } else if (el.innerHTML !== html && document.activeElement !== el) {
      el.innerHTML = html;
      lastHtmlRef.current = html;
    } else if (el.innerHTML !== html && lastHtmlRef.current !== html) {
      // External sync (e.g., undo/redo or synced block edit)
      el.innerHTML = html;
      lastHtmlRef.current = html;
    }
  }, [html]);

  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus();
      const range = document.createRange();
      const sel = window.getSelection();
      range.selectNodeContents(ref.current);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [autoFocus]);

  const handleInput = () => {
    const el = ref.current;
    if (!el) return;
    const plain = el.textContent || '';

    // 1. Check live Markdown block auto-triggers
    if (onMarkdownTrigger) {
      const trigger = detectMarkdownBlockTrigger(plain);
      if (trigger) {
        el.innerHTML = trigger.remainingText;
        lastHtmlRef.current = trigger.remainingText;
        onMarkdownTrigger(trigger.type, trigger.remainingText, trigger.extraProperties);
        onSlashClose?.();
        return;
      }
    }

    // 2. Check Slash command trigger
    if (onSlashTrigger) {
      const slashMatch = plain.match(/(?:^|\s)\/([^\s]*)$/);
      if (slashMatch) {
        const rect = el.getBoundingClientRect();
        onSlashTrigger(slashMatch[1], rect);
      } else {
        onSlashClose?.();
      }
    }

    // 3. Check inline Markdown shortcuts (**bold**, *italic*, `code`, ~strike~)
    const rawHtml = el.innerHTML;
    const inline = applyInlineMarkdownShortcuts(rawHtml);
    if (inline.changed) {
      el.innerHTML = inline.html;
      // Place caret at end
      const range = document.createRange();
      const sel = window.getSelection();
      range.selectNodeContents(el);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
      lastHtmlRef.current = inline.html;
      onChange(inline.html);
      return;
    }

    lastHtmlRef.current = rawHtml;
    onChange(rawHtml);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const text = e.clipboardData.getData('text/plain');
    const sel = window.getSelection();
    // Notion behavior: pasting a URL over selected text turns selection into a link!
    if (text && /^https?:\/\/\S+$/i.test(text.trim()) && sel && sel.toString().trim().length > 0) {
      e.preventDefault();
      document.execCommand('createLink', false, text.trim());
      handleInput();
      return;
    }
    e.preventDefault();
    document.execCommand('insertText', false, text);
    handleInput();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (onKeyCommand) {
      onKeyCommand(e);
      if (e.defaultPrevented) return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onEnterKey?.();
      return;
    }

    if (e.key === 'Backspace') {
      const plain = ref.current?.textContent || '';
      if (plain.length === 0) {
        e.preventDefault();
        onBackspaceEmpty?.();
      }
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const mention = target.closest('[data-page-mention]') as HTMLElement | null;
    if (mention && onNavigatePage) {
      e.preventDefault();
      const pid = mention.getAttribute('data-page-mention');
      if (pid) onNavigatePage(pid);
    }
  };

  return (
    <div
      ref={ref}
      data-block-editable={blockId}
      contentEditable={!readOnly}
      suppressContentEditableWarning
      data-placeholder={placeholder}
      onInput={handleInput}
      onPaste={handlePaste}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      className={`outline-none break-words whitespace-pre-wrap min-h-[1.5em] ${className}`}
    />
  );
};
