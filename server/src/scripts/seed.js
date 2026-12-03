import { getEnv } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { Resource } from '../models/Resource.js';
import { VenueSettings } from '../models/VenueSettings.js';

const DEFAULT_RESOURCES = [
  {
    code: 'GTA6',
    name: 'GTA 6',
    description:
      'Dedicated PlayStation setup configured exclusively for Grand Theft Auto VI.',
    gameList: ['Grand Theft Auto VI'],
    maxMembersPerBooking: 4,
    isActive: true,
    sortOrder: 1
  },
  {
    code: 'MULTI_GAME',
    name: 'Multi-Game PS',
    description:
      'PlayStation system loaded with our curated collection of multiplayer and story titles.',
    gameList: [
      "Marvel's Spider-Man 2",
      'God of War Ragnarök',
      '2K27',
      'Mortal Kombat 2',
      'Asphalt',
      'Ghost of Tsushima'
    ],
    maxMembersPerBooking: 4,
    isActive: true,
    sortOrder: 2
  }
];

const DEFAULT_VENUE_SETTINGS = {
  singletonKey: 'ACTIVE_SETTINGS',
  shopName: 'Gaming Zone',
  shopContact: '+91 93453 86055',
  shopAddress: '',
  timezone: 'Asia/Kolkata',
  openingTime: '10:00',
  closingTime: '23:00',
  operatingDays: [0, 1, 2, 3, 4, 5, 6],
  closedDates: [],
  slotDurationMinutes: 60,
  maxConsecutiveSlots: 3,
  maxVenueCapacity: 6,
  maxAdvanceBookingDays: 7,
  bookingCutoffMinutes: 15,
  pricing: {
    GTA6: {
      basePricePerHour: 150,
      additionalPersonPricePerHour: 30
    },
    MULTI_GAME: {
      basePricePerHour: 160,
      additionalPersonPricePerHour: 60
    }
  }
};

export async function runSeed() {
  const resourceResults = [];
  for (const resData of DEFAULT_RESOURCES) {
    const doc = await Resource.findOneAndUpdate(
      { code: resData.code },
      { $setOnInsert: resData },
      { upsert: true, new: true, runValidators: true }
    );
    resourceResults.push(doc.code);
  }

  const settings = await VenueSettings.findOneAndUpdate(
    { singletonKey: 'ACTIVE_SETTINGS' },
    { $setOnInsert: DEFAULT_VENUE_SETTINGS },
    { upsert: true, new: true, runValidators: true }
  );

  return { resources: resourceResults, settingsId: settings._id.toString() };
}

async function main() {
  const env = getEnv();
  await connectDB(env.ACTIVE_MONGODB_URI);

  try {
    const result = await runSeed();
    console.log('Seed completed successfully:', JSON.stringify(result));
  } finally {
    await disconnectDB();
  }
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  main().catch((err) => {
    console.error('Seed failed:', err.message);
    process.exit(1);
  });
}
