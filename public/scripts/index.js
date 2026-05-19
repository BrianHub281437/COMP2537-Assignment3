// ===== Game State =====
let firstCard = null;
let secondCard = null;
let lockBoard = false;
let clicks = 0;
let pairsMatched = 0;
let totalPairs = 0;
let timeLeft = 0;
let timerInterval = null;
let gameStarted = false;
let gameOver = false;
let powerUpUsed = false;

// ===== Difficulty Settings =====
const difficultySettings = {
  easy: { pairs: 3, time: 60 },
  medium: { pairs: 6, time: 120 },
  hard: { pairs: 9, time: 150 }
};

// ===== Fetch Random Pokemon =====
async function fetchRandomPokemon(numPairs) {
  const maxId = 1025;
  const ids = new Set();

  while (ids.size < numPairs) {
    const randomId = Math.floor(Math.random() * maxId) + 1;
    ids.add(randomId);
  }

  const promises = Array.from(ids).map(id =>
    fetch(`https://pokeapi.co/api/v2/pokemon/${id}`)
      .then(res => res.json())
      .then(data => ({
        id: data.id,
        name: data.name,
        image: data.sprites.other['official-artwork'].front_default
      }))
  );

  const pokemonList = await Promise.all(promises);
  return pokemonList;
}

// ===== Create Cards =====
function createCards(pokemonList) {
  const $grid = $('#game_grid');
  $grid.empty();

  // Duplicate each pokemon for pairs and shuffle
  let cards = [];
  pokemonList.forEach(pokemon => {
    cards.push({ ...pokemon });
    cards.push({ ...pokemon });
  });

  // Fisher-Yates shuffle
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }

  cards.forEach((pokemon, index) => {
    const $card = $(`
      <div class="card" data-pokemon-id="${pokemon.id}">
        <div class="card_inner">
          <div class="front_face">
            <img src="${pokemon.image}" alt="${pokemon.name}">
          </div>
          <div class="back_face">
            <img src="public/images/back.webp" alt="Card Back">
          </div>
        </div>
      </div>
    `);
    $grid.append($card);
  });
}

// ===== Card Click Handler =====
function handleCardClick() {
  if (lockBoard) return;
  if (gameOver) return;
  if (!gameStarted) return;

  const $card = $(this);

  // Ignore if already flipped or matched
  if ($card.hasClass('flip') || $card.hasClass('matched')) return;

  $card.addClass('flip');
  clicks++;
  updateStatus();

  if (!firstCard) {
    firstCard = $card;
    return;
  }

  secondCard = $card;
  lockBoard = true;

  checkMatch();
}

// ===== Check Match =====
function checkMatch() {
  const firstId = firstCard.data('pokemon-id');
  const secondId = secondCard.data('pokemon-id');

  if (firstId === secondId) {
    // Match found
    firstCard.addClass('matched').off('click');
    secondCard.addClass('matched').off('click');
    pairsMatched++;
    updateStatus();
    resetSelections();

    // Check win condition
    if (pairsMatched === totalPairs) {
      endGame(true);
    }
  } else {
    // No match - flip back after delay
    setTimeout(() => {
      firstCard.removeClass('flip');
      secondCard.removeClass('flip');
      resetSelections();
    }, 1000);
  }
}

// ===== Reset Card Selections =====
function resetSelections() {
  firstCard = null;
  secondCard = null;
  lockBoard = false;
}

// ===== Timer =====
function startTimer() {
  const difficulty = $('#difficulty').val();
  timeLeft = difficultySettings[difficulty].time;
  updateStatus();

  timerInterval = setInterval(() => {
    timeLeft--;
    updateStatus();

    if (timeLeft <= 0) {
      endGame(false);
    }
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

// ===== Update Status Display =====
function updateStatus() {
  const pairsLeft = totalPairs - pairsMatched;
  $('#clicks-display').text(`Clicks: ${clicks}`);
  $('#pairs-matched-display').text(`Matched: ${pairsMatched}`);
  $('#pairs-left-display').text(`Left: ${pairsLeft}`);
  $('#total-pairs-display').text(`Total: ${totalPairs}`);
  $('#timer-display').text(`Time: ${timeLeft}s`);
}

// ===== End Game =====
function endGame(won) {
  gameOver = true;
  gameStarted = false;
  stopTimer();
  lockBoard = true;

  const $overlay = $('#message-overlay');
  const $text = $('#message-text');

  if (won) {
    $text.text('You Win!');
    $text.removeClass('lose-message').addClass('win-message');
  } else {
    $text.text('Game Over!');
    $text.removeClass('win-message').addClass('lose-message');
  }

  $overlay.removeClass('hidden');
}

// ===== Start Game =====
async function startGame() {
  // Reset state
  stopTimer();
  firstCard = null;
  secondCard = null;
  lockBoard = false;
  clicks = 0;
  pairsMatched = 0;
  gameOver = false;
  powerUpUsed = false;
  $('#powerup-btn').removeClass('used');
  $('#message-overlay').addClass('hidden');

  const difficulty = $('#difficulty').val();
  totalPairs = difficultySettings[difficulty].pairs;
  timeLeft = difficultySettings[difficulty].time;
  updateStatus();

  // Show loading state
  const $grid = $('#game_grid');
  $grid.empty().addClass('loading');

  try {
    const pokemonList = await fetchRandomPokemon(totalPairs);
    $grid.removeClass('loading');
    createCards(pokemonList);

    // Attach click handlers
    $('.card').on('click', handleCardClick);

    gameStarted = true;
    startTimer();
  } catch (err) {
    $grid.removeClass('loading');
    $grid.html('<p style="text-align:center;width:100%;padding:20px;">Failed to load Pokemon. Please try again.</p>');
  }
}

// ===== Reset Game =====
function resetGame() {
  startGame();
}

// ===== Power-Up: Peek =====
function activatePowerUp() {
  if (powerUpUsed || !gameStarted || gameOver) return;

  powerUpUsed = true;
  $('#powerup-btn').addClass('used');
  lockBoard = true;

  // Flip all unmatched cards
  $('.card').not('.matched').not('.flip').addClass('flip peek-flip');

  // Also keep currently flipped cards visible
  setTimeout(() => {
    // Flip them all back (except matched ones)
    $('.card.peek-flip').removeClass('flip peek-flip');

    // Reset any in-progress selections
    if (firstCard && !firstCard.hasClass('matched')) {
      firstCard.removeClass('flip');
    }
    if (secondCard && !secondCard.hasClass('matched')) {
      secondCard.removeClass('flip');
    }
    firstCard = null;
    secondCard = null;
    lockBoard = false;
  }, 2000);
}

// ===== Theme Toggle =====
function applyTheme(theme) {
  $('html').attr('data-theme', theme);
}

// ===== Document Ready =====
$(document).ready(function () {
  // Initialize status display
  updateStatus();

  // Start button
  $('#start-btn').on('click', startGame);

  // Reset button
  $('#reset-btn').on('click', resetGame);

  // Power-Up button
  $('#powerup-btn').on('click', activatePowerUp);

  // Theme selector
  $('#theme').on('change', function () {
    applyTheme($(this).val());
  });

  // Message overlay close
  $('#message-close-btn').on('click', function () {
    $('#message-overlay').addClass('hidden');
    startGame();
  });
});
