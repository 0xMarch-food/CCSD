import { useState, useEffect } from 'react'
import useStore from '../../store'

// 标题渐变 SVG —— viewBox 1120×144
const titleGradientRaw = `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="144" viewBox="0 0 1120 144" preserveAspectRatio="none">
  <defs>
    <radialGradient id="g" cx="0" cy="0" r="10" gradientUnits="userSpaceOnUse" gradientTransform="matrix(112 -9.6794 8.2144 14.724 0.000036337 96.794)">
      <stop offset="0.19557" stop-color="#79DEFF"/>
      <stop offset="0.44863" stop-color="#BCEEFF"/>
      <stop offset="0.70169" stop-color="#FFFFFF"/>
      <stop offset="0.77626" stop-color="#C6FFFE"/>
      <stop offset="0.85084" stop-color="#8DFFFD"/>
      <stop offset="0.92542" stop-color="#55FFFC"/>
      <stop offset="0.96271" stop-color="#38FFFC"/>
      <stop offset="1" stop-color="#1CFFFB"/>
    </radialGradient>
  </defs>
  <rect width="1120" height="144" fill="url(#g)"/>
</svg>`

// 按钮渐变 SVG —— viewBox 119×44
const buttonGradientRaw = `<svg xmlns="http://www.w3.org/2000/svg" width="119" height="44" viewBox="0 0 119 44" preserveAspectRatio="none">
  <defs>
    <radialGradient id="g" cx="0" cy="0" r="10" gradientUnits="userSpaceOnUse" gradientTransform="matrix(11.9 -2.9576 0.87278 4.499 0.0000038608 29.576)">
      <stop offset="0.19557" stop-color="#79DEFF"/>
      <stop offset="0.44863" stop-color="#BCEEFF"/>
      <stop offset="0.70169" stop-color="#FFFFFF"/>
      <stop offset="0.77626" stop-color="#C6FFFE"/>
      <stop offset="0.85084" stop-color="#8DFFFD"/>
      <stop offset="0.92542" stop-color="#55FFFC"/>
      <stop offset="0.96271" stop-color="#38FFFC"/>
      <stop offset="1" stop-color="#1CFFFB"/>
    </radialGradient>
  </defs>
  <rect width="119" height="44" fill="url(#g)"/>
</svg>`

const titleGradientUri = `data:image/svg+xml,${encodeURIComponent(titleGradientRaw)}`
const buttonGradientUri = `data:image/svg+xml,${encodeURIComponent(buttonGradientRaw)}`

const titleStyle = {
  fontFamily: '"Geist", sans-serif',
  fontWeight: 500,
  fontSize: 72,
  lineHeight: '72px',
  letterSpacing: '-1.44px',
  backgroundImage: `url("${titleGradientUri}")`,
  backgroundSize: 'cover',
  backgroundClip: 'text',
  WebkitBackgroundClip: 'text',
  color: 'transparent',
  WebkitTextFillColor: 'transparent',
}

const subtitleBase = {
  fontFamily: '"Geist", sans-serif',
  fontWeight: 400,
  fontSize: 18,
  lineHeight: '28px',
  color: '#fff',
}

// 副标题文本
const subtitleText1 =
  '突破传统单一抵押模式，结合资产分层风控与储备池回购机制，构建稳健的链上稳定体系。'
const subtitleText2 = '快来加入我们吧！'

function useTypewriter(text, typingSpeed = 60) {
  const [displayedText, setDisplayedText] = useState('')
  const [charIndex, setCharIndex] = useState(0)
  const [showCursor, setShowCursor] = useState(true)

  const finished = charIndex >= text.length

  useEffect(() => {
    const cursorInterval = setInterval(() => {
      setShowCursor((prev) => !prev)
    }, 530)
    return () => clearInterval(cursorInterval)
  }, [])

  useEffect(() => {
    if (finished) return

    const timer = setTimeout(() => {
      setDisplayedText(text.slice(0, charIndex + 1))
      setCharIndex(charIndex + 1)
    }, typingSpeed)
    return () => clearTimeout(timer)
  }, [charIndex, text, typingSpeed, finished])

  return { displayedText, finished, showCursor }
}

function Landing() {
  const { setShowAccountModal } = useStore()
  const { displayedText, finished, showCursor } = useTypewriter(subtitleText2)

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 96px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
      }}
    >
      {/* 大标题 */}
      <h1
        style={{
          ...titleStyle,
          marginBottom: 32,
          textAlign: 'center',
        }}
      >
        CCSD
        <br />
        Multi-Collateral Stable Prototype
      </h1>

      {/* 副标题第一段 */}
      <p
        style={{
          ...subtitleBase,
          marginBottom: 18,
          maxWidth: 760,
        }}
      >
        {subtitleText1}
      </p>

      {/* 副标题第二段 */}
      <p
        style={{
          ...subtitleBase,
          marginBottom: 40,
        }}
      >
        {displayedText}
        {!finished && (
          <span
            style={{
              opacity: showCursor ? 1 : 0,
              transition: 'opacity 0.1s',
            }}
          >
            ▎
          </span>
        )}
      </p>

      {/* 按钮模块 */}
      <div
        style={{
          position: 'relative',
          display: 'inline-block',
          borderRadius: 12,
        }}
      >
        {/* 外层光环 —— inset -4px + border-radius 12px */}
        <div
          style={{
            position: 'absolute',
            inset: -4,
            borderRadius: 12,
            border: '4px solid rgba(255,255,255,0.1)',
            pointerEvents: 'none',
          }}
        />
        {/* 按钮本体 */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '10px 72px',
            borderRadius: 8,
            overflow: 'hidden',
            backgroundImage: `url("${buttonGradientUri}")`,
            backgroundSize: 'cover',
            cursor: 'pointer',
            transition: 'transform 0.2s ease, box-shadow 0.2s ease',
          }}
          onClick={() => setShowAccountModal(true)}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'scale(1.03)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'scale(1)'
          }}
        >
          {/* 内发光叠加层 */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 8,
              boxShadow: 'inset 0px 4px 4px 0px rgba(255,255,255,0.15)',
              pointerEvents: 'none',
            }}
          />
          {/* 按钮文字 */}
          <span
            style={{
              position: 'relative',
              fontFamily: '"Geist", sans-serif',
              fontWeight: 600,
              fontSize: 16,
              lineHeight: '24px',
              color: '#050505',
            }}
          >
            快速开始
          </span>
        </div>
      </div>
    </div>
  )
}

export default Landing
