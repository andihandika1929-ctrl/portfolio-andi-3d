// Monogram AH untuk Andi Handika
export function Logo({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true" className={className}>
            <rect x="1.5" y="1.5" width="33" height="33" rx="8" fill="none" stroke="currentColor" strokeWidth="1.8" opacity="0.5" />
            <path d="M8.5 25.5 L14.2 10.5 L19.8 25.5 M10.6 20.6 H17.7" fill="none" stroke="#4f8cff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M22 10.5 V25.5 M27.8 10.5 V25.5 M22 18 H27.8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    )
}
