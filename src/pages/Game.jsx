import { useState } from 'react'
import Board from '../components/Board'
import { createBoard } from '../game/board'

export default function Game() {
  const [hexes, setHexes] = useState(() => createBoard())
  return (
    <>
      <Board hexes={hexes} />
      <button onClick={() => setHexes(createBoard())}>New board</button>
    </>
  )
}