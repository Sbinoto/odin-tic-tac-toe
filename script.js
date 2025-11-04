(function main() {
    const pubSub = (function () {

        let changes = {};

        const publish = function (change, value) {
            if (!changes[change]) {
                return
            };
            changes[change].forEach((func) => { func(value) });
        };

        const subscribe = function (change, ...func) {
            if (!changes[change]) {
                changes[change] = [];
            };
            changes[change].push(...func)
        };

        return { publish, subscribe }

    })();

    const gameBoard = (function () {

        let matrix = [];
        let markings = 0;

        const set = () => {
            matrix = [];
            markings = 0;
            for (let y = 0; y < 3; y++) {
                let row = [];
                for (let x = 0; x < 3; x++) {
                    row.push(null);
                };
                matrix.push(row);
            };
            pubSub.publish("boardSet", 1);
        };

        set();

        const mark = (mark, coordinate) => {
            let [row, col] = coordinate;
            if (matrix[row][col]) return;
            matrix[row][col] = mark;
            markings++;
            pubSub.publish("played", [mark, row, col]);
            check();
        };

        const check = () => {

            if (matrix[1][1]) {
                const ltrDiagonal = matrix[1][1] == matrix[0][0] && matrix[1][1] == matrix[2][2];
                const rtlDiagonal = matrix[1][1] == matrix[0][2] && matrix[1][1] == matrix[2][0];
                if (ltrDiagonal || rtlDiagonal) {
                    pubSub.publish("roundEnd", matrix[1][1]);
                    return;
                }
            };
            let colSet = [matrix[0][0], matrix[0][1], matrix[0][2]];
            for (let row = 0; row < 3; row++) {
                let rowWin = true;
                for (let col = 0; col < 3; col++) {
                    if (!matrix[row][col]) {
                        rowWin = false;
                    };
                    if (matrix[col][row] != colSet[row]) {
                        colSet[row] = null;
                    };
                    if (matrix[row][col] != matrix[row][row]) {
                        rowWin = false;
                    };
                };
                if (rowWin) {
                    pubSub.publish("roundEnd", matrix[row][row]);
                    return;
                };
            };
            for (const mark of colSet) {
                if (mark) {
                    pubSub.publish("roundEnd", mark)
                };
            };
            if (markings == 9) {
                pubSub.publish("roundEnd", 0);
            };
        };

        const show = () => {
            return matrix;
        };

        return { mark, set, show };

    })();

    function player(pnumber, marking, pname) {

        let score = 0;
        const number = pnumber;
        const mark = marking;
        const name = pname;
        const play = (coordinate) => {
            gameBoard.mark(mark, coordinate);
        };
        const updatePlayer = (marking) => {
            if (marking != mark) return;
            score++;
            pubSub.publish("win", [number, mark, name, score]);
        };

        pubSub.subscribe("roundEnd", updatePlayer);

        return { play, name, score }
    };

    const ticTacToe = (function () {

        let playerX;
        let playerO;
        let rounds = 0;
        let turn=-1;

        const changeTurn = () => {
            turn++;
            let name;
            let marking;
            if (turn % 2 == 0) {
                name = playerX.name;
                marking = "X";
            } else {
                name = playerO.name;
                marking = "O";
            };
            output.changeTurn(name, marking);
        };

        const init = (names) => {
            let [name1, name2] = names;
            playerX = player(1, "X", name1);
            playerO = player(2, "O", name2);
            rounds = 0;
            output.updatePlayer([1, "X", name1, 0]);
            output.updatePlayer([2, "O", name2, 0]);
            changeTurn();
        };

        const playRound = (coordinate) => {
            if (turn % 2 == 0) {
                playerX.play(coordinate);
            } else {
                playerO.play(coordinate)
            };
        };

        const roundEnd = () => {
            rounds++;
            turn = 0;
            output.setRound(rounds);
        };

        const boardSet = ()=>{
            turn=-1;
            changeTurn();
        };

        pubSub.subscribe("gameStart", init)
        pubSub.subscribe("play", playRound)
        pubSub.subscribe("played", changeTurn);
        pubSub.subscribe("roundEnd", roundEnd);
        pubSub.subscribe("boardSet", boardSet);

        return { init, playRound };

    })();

    const DOMManager = (function () {

        let board = [];
        let cells = Array.from(document.querySelectorAll(".cell"));
        for (let y = 0; y < 3; y++) {
            let row = [];
            for (let x = 0; x < 3; x++) {

                row.push(cells[y * 3 + x]);
            }
            board.push(row);
        };
        let playerBoards = new Object;
        const players = Array.from(document.querySelectorAll(".player"));
        for (let player = 1; player <= 2; player++) {
            playerBoards[player] = {};
            playerBoards[player]["name"] = players[player - 1].querySelector(" .name");
            playerBoards[player]["score"] = players[player - 1].querySelector(" .score");
        };

        const roundCounter = document.querySelector(".round");
        const turnTracker = document.querySelector(".turn");
        const resetButton= document.querySelector(".reset");
        const dialog = {};
        dialog.dialog = document.querySelector("dialog");
        dialog.dialog.showModal();
        dialog.p1 = dialog.dialog.querySelector("#p1");
        dialog.p2 = dialog.dialog.querySelector("#p2");
        dialog.submitBtn = dialog.dialog.querySelector("button");

        return { board, playerBoards, roundCounter, turnTracker, dialog, resetButton };

    })();

    const input = (function () {

        let boardResponsive = true;

        const play = (y, x) => {
            if (!boardResponsive) return;
            pubSub.publish("play", [y, x]);
        };

        const init = () => {
            pubSub.publish("gameStart", [DOMManager.dialog.p1.value, DOMManager.dialog.p2.value]);
        };

        DOMManager.dialog.submitBtn.addEventListener("click", init)
        for (let y = 0; y < 3; y++) {
            for (let x = 0; x < 3; x++) {
                DOMManager.board[y][x].addEventListener("click", () => play(y, x))
            }
        }

        const reset= ()=>{
            gameBoard.set();
        };

        DOMManager.resetButton.addEventListener("click", reset);

        pubSub.subscribe("roundEnd", ()=>{boardResponsive=false});
        pubSub.subscribe("boardSet", ()=>{boardResponsive=true});

    })();

    const output = (function () {

        const mark = (location) => {
            const [mark, row, col] = location;
            DOMManager.board[row][col].textContent = `${mark}`;
        };

        const clear = () => {
            for (let y = 0; y < 3; y++) {
                for (let x = 0; x < 3; x++) {
                    DOMManager.board[y][x].textContent = '';
                };
            };
        };

        const setRound = (rounds) => {
            DOMManager.roundCounter.textContent = rounds;
        };

        const changeTurn = (name, marking) => {
            DOMManager.turnTracker.textContent = `${name}(${marking})'s turn`
        };

        const updatePlayer = (info) => {
            if (info==0) return;
            let [number,mark, name, score] = info;
            DOMManager.playerBoards[number]["name"].textContent = name;
            DOMManager.playerBoards[number]["score"].textContent = score;
        };

        const roundConclusion = (info)=>{
            if (info==0){
                DOMManager.turnTracker.textContent="Draw";
                return;
            };
            let [number,mark, name, score] = info;
            DOMManager.turnTracker.textContent= `${name}(${mark}) won`
        };

        pubSub.subscribe("played", mark);
        pubSub.subscribe("boardSet", clear);
        pubSub.subscribe("roundEnd", roundConclusion)
        pubSub.subscribe("win", updatePlayer, roundConclusion);

        return { setRound, changeTurn, updatePlayer}
    })();
})();