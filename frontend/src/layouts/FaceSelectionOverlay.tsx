export type FaceSelectionPoint = {
    x: number;
    y: number;
};

export type FaceSelectionBox = {
    faceIndex: number;
    corners: FaceSelectionPoint[];
};

type Props = {
    boxes: FaceSelectionBox[];
    aspect: number;
    selectedFaceIndex: number | null;
    disabled?: boolean;
    onSelect: (faceIndex: number) => void;
};

export default function FaceSelectionOverlay({
    boxes,
    aspect,
    selectedFaceIndex,
    disabled = false,
    onSelect
}: Props) {
    if (!boxes.length || !Number.isFinite(aspect) || aspect <= 0) return null;

    return (
        <svg
            className="n2-face-selection-overlay"
            viewBox={`0 0 ${aspect * 100} 100`}
            style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                zIndex: 1000,
                pointerEvents: 'none',
                overflow: 'hidden'
            }}
            aria-label="Các khuôn mặt được nhận diện"
        >
            {boxes.slice(0, 5).map((box, index) => {
                if (box.corners.length !== 4) return null;

                const selected = box.faceIndex === selectedFaceIndex;
                const points = box.corners.map(p => `${p.x * aspect * 100},${p.y * 100}`).join(' ');
                const left = Math.min(...box.corners.map(p => p.x)) * aspect * 100;
                const top = Math.min(...box.corners.map(p => p.y)) * 100;

                return (
                    <g
                        key={box.faceIndex}
                        className={`n2-face-box ${selected ? 'selected' : ''}`}
                        role="button"
                        tabIndex={disabled ? -1 : 0}
                        aria-label={`Chọn khuôn mặt ${index + 1}`}
                        aria-pressed={selected}
                        aria-disabled={disabled}
                        onClick={e => {
                            e.stopPropagation();
                            if (!disabled) onSelect(box.faceIndex);
                        }}
                        onKeyDown={e => {
                            if (disabled || (e.key !== 'Enter' && e.key !== ' ')) return;
                            e.preventDefault();
                            e.stopPropagation();
                            onSelect(box.faceIndex);
                        }}
                    >
                        <polygon
                            points={points}
                            fill={selected ? '#7654d526' : '#ffffff0d'}
                            stroke={selected ? '#7654d5' : '#ffffff'}
                            strokeWidth={selected ? 2.5 : 1.5}
                            strokeDasharray={selected ? undefined : '5 3'}
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                            style={{
                                pointerEvents: disabled ? 'none' : 'all',
                                cursor: disabled ? 'default' : 'pointer'
                            }}
                            onPointerDown={e => {
                                e.stopPropagation();
                            }}
                        />

                        <text
                            x={left + 1}
                            y={Math.max(4, top - 1.5)}
                            fill={selected ? '#7654d5' : '#ffffff'}
                            stroke="#252033"
                            strokeWidth={0.5}
                            paintOrder="stroke"
                            fontSize={3}
                            fontWeight={600}
                        >
                            Mặt {index + 1}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
}