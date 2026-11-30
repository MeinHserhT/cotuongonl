import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const size = {
  width: 64,
  height: 64,
};
export const contentType = 'image/png';

const iansuiFont = readFileSync(path.join(process.cwd(), 'public/fonts/iansui-icon.ttf'));

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'transparent',
        }}
      >
        <div
          style={{
            width: '60px',
            height: '60px',
            borderRadius: '30px',
            background: '#5C3A21',
            border: '3px solid #C89D66',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#FDF6E9',
            fontSize: '36px',
            fontWeight: 400,
            fontFamily: 'Iansui',
            lineHeight: 1,
          }}
        >
          將
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        {
          name: 'Iansui',
          data: iansuiFont,
          weight: 400,
          style: 'normal',
        },
      ],
    }
  );
}
