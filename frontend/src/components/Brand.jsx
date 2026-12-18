const mark = import.meta.env.BASE_URL + 'speakflow-mark.webp';

export function BrandMark() {
    return <img src={mark} width="40" height="40" alt="" className="size-10 shrink-0" />;
}

export default function Brand({ as: Heading = 'span', subtitle }) {
    return (
        <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark />
            <div className="min-w-0">
                <Heading className="block whitespace-nowrap text-xl leading-5 font-semibold tracking-[-0.055em] text-sf-cream">
                    Speak<span className="text-sf-mint">Flow</span>
                </Heading>
                {subtitle && <p className="mt-1 truncate text-xs text-sf-muted">{subtitle}</p>}
            </div>
        </div>
    );
}
