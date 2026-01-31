let isActive = true; 
let mode = "NORMAL";

window.addEventListener('keydow', (e) => {
	if(!isActive) return;

	if(mode === 'NORMAL'){
		handleNormalMode(e);
	} else if (mode === 'INSERT'){
		if (e.key === 'Escape'){
			mode = 'NORMAL';
			console.log("Switched to NORMAL mode");
			e.preventDefault();
		}
	}
}, true); 

// Command Handler

function handleNormalMode(e){	
	//Stopping char's from being typed
	e.preventDefault();
	e.stopPropagation(); 

	const key = e.key;

	if(key === 'i'){
		mode = 'INSERT';
		console.log("Switched to INSERT Mode");
	} else if (key === 'j'){
		moveCursor('ArrowDown');
	} else if (key === 'k'){
		moveCursor('ArrowUp');
	}
}

function moveCursor(direction){
	const event = new KeyboardEvent('keydown', {
		key: direction,
		code: direction,
		keyCode: (direction === 'ArrowDown' ? 40 : 38),
		which: (direction === 'ArrowDown' ? 40 : 38),
		bubbles: true,
		composed: true
	});

	document.activeElement.dispatchEvent(event);
}
