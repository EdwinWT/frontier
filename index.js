function StartButton() {
    return (
        <a href="game.html">
            <button>Play</button>
        </a>
    );
}

export default function Frontier() {
    return (
        <div>
            <a id="title" href="index.html">
                <h1>Frontier</h1>
            </a>
            <StartButton/>
        </div>
    );
}