import { useState, useRef, useEffect } from 'react'
import { Send, Bot } from 'lucide-react'
import { sendChatMessage, completeScreening } from '../lib/api'
import { ProgressBar } from './ProgressBar'

interface Message {
  id: string
  role: 'ai' | 'candidate'
  content: string
}

interface ChatInterviewProps {
  interviewId: string
  firstMessage: string
  totalQuestions: number
  onComplete: (passed: boolean) => void
}

export function ChatInterview({ interviewId, firstMessage, totalQuestions, onComplete }: ChatInterviewProps) {
  const [messages, setMessages] = useState<Message[]>([
    { id: '0', role: 'ai', content: firstMessage },
  ])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [isSending, setIsSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  async function handleSend() {
    const text = input.trim()
    if (!text || isSending) return

    const candidateMsg: Message = { id: Date.now().toString(), role: 'candidate', content: text }
    setMessages(prev => [...prev, candidateMsg])
    setInput('')
    setIsSending(true)
    setIsTyping(true)

    try {
      const res = await sendChatMessage(interviewId, text)
      setIsTyping(false)
      const aiMsg: Message = { id: (Date.now() + 1).toString(), role: 'ai', content: res.content }
      setMessages(prev => [...prev, aiMsg])
      setQuestionIndex(res.current_question_index ?? questionIndex)

      if (res.is_screening_complete) {
        const screening = await completeScreening(interviewId)
        setTimeout(() => onComplete(screening.passed), 1200)
      }
    } catch {
      setIsTyping(false)
      const errMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'ai',
        content: 'Désolé, une erreur est survenue. Veuillez réessayer.',
      }
      setMessages(prev => [...prev, errMsg])
    } finally {
      setIsSending(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Progress */}
      <div className="px-4 pt-4 pb-3" style={{ borderBottom: '0.5px solid #D1FAE5' }}>
        <ProgressBar
          current={Math.min(questionIndex + 1, totalQuestions)}
          total={totalQuestions}
          label="Questions"
        />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`flex items-end gap-2 animate-fade-in ${msg.role === 'candidate' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            {msg.role === 'ai' && (
              <div
                className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center"
                style={{ backgroundColor: '#1B5E4B' }}
              >
                <Bot size={16} color="#fff" />
              </div>
            )}
            <div
              className="max-w-[80%] px-4 py-3 text-sm leading-relaxed"
              style={{
                borderRadius: '20px',
                ...(msg.role === 'ai'
                  ? { backgroundColor: '#E8F5EC', color: '#065F46', borderBottomLeftRadius: 4 }
                  : { backgroundColor: '#1B5E4B', color: '#fff', borderBottomRightRadius: 4 }),
              }}
            >
              {msg.content}
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex items-end gap-2 animate-fade-in">
            <div
              className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center"
              style={{ backgroundColor: '#1B5E4B' }}
            >
              <Bot size={16} color="#fff" />
            </div>
            <div
              className="px-4 py-3"
              style={{ backgroundColor: '#E8F5EC', borderRadius: '20px', borderBottomLeftRadius: 4 }}
            >
              <div className="dot-typing flex items-center h-4">
                <span /><span /><span />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-4 pb-6 pt-3" style={{ borderTop: '0.5px solid #D1FAE5' }}>
        <div
          className="flex items-center gap-2 rounded-[10px] px-4 py-2"
          style={{ border: '1px solid #D1FAE5', backgroundColor: '#fff' }}
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Votre réponse..."
            disabled={isSending}
            className="flex-1 text-sm outline-none bg-transparent"
            style={{ color: '#2B3A4E' }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isSending}
            className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-opacity disabled:opacity-40"
            style={{ backgroundColor: '#1B5E4B' }}
          >
            <Send size={14} color="#fff" />
          </button>
        </div>
      </div>
    </div>
  )
}
