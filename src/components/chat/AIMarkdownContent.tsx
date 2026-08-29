import React from 'react';
import Markdown from 'react-markdown';

interface AIMarkdownContentProps {
  content: string;
  isStreaming?: boolean;
}

export const AIMarkdownContent: React.FC<AIMarkdownContentProps> = ({ content, isStreaming = false }) => {
  return (
    <div className="prose prose-xs sm:prose-sm dark:prose-invert max-w-none break-words leading-relaxed select-text space-y-2">
      <Markdown
        components={{
          p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
          h1: ({ children }) => <h1 className="text-base font-bold my-2 text-slate-900 dark:text-white">{children}</h1>,
          h2: ({ children }) => <h2 className="text-sm font-bold my-1.5 text-slate-900 dark:text-white">{children}</h2>,
          h3: ({ children }) => <h3 className="text-xs font-bold my-1 text-slate-900 dark:text-white">{children}</h3>,
          ul: ({ children }) => <ul className="list-disc pl-4 space-y-1 my-1.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-4 space-y-1 my-1.5">{children}</ol>,
          li: ({ children }) => <li className="leading-snug">{children}</li>,
          strong: ({ children }) => <strong className="font-bold text-slate-900 dark:text-white">{children}</strong>,
          code: ({ children, className }) => {
            const isCodeBlock = className && className.includes('language-');
            if (isCodeBlock) {
              return (
                <div className="my-2 rounded-xl bg-slate-900 p-3 text-slate-100 font-mono text-xs overflow-x-auto border border-slate-700/80">
                  <code>{children}</code>
                </div>
              );
            }
            return (
              <code className="px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-700/70 font-mono text-[11px] text-blue-600 dark:text-blue-400">
                {children}
              </code>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-blue-500 pl-3 my-2 italic text-slate-600 dark:text-slate-400">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:opacity-80 transition-opacity"
            >
              {children}
            </a>
          ),
        }}
      >
        {content}
      </Markdown>
      {isStreaming ? (
        <span className="inline-block w-1.5 h-3.5 bg-blue-500 animate-pulse ml-0.5 align-middle rounded-xs" />
      ) : (
        <p className="text-[10px] text-slate-400 dark:text-slate-500 pt-1.5 mt-1 border-t border-slate-100 dark:border-slate-800/60 font-medium italic select-none">
          GrodXG AI hata yapabilir; önemli bilgileri kontrol edin.
        </p>
      )}
    </div>
  );
};
