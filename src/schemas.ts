import * as v from "valibot";
import { API_SUCCESS_VALUES } from "./config.js";

/*
 * Null policy: the API sends `null` for data a PNR does not contain (e.g. no
 * ticket number yet, unknown aircraft). Lists are parsed as `[]` and
 * descriptive fields as `null`, also when the API omits their key. Only the
 * fields needed to show a flight (flight number, airline, airport codes, times,
 * timezones) and the passenger name stay required: without them the response
 * is unusable.
 */

/** A descriptive field the API may send as `null` or omit, parsed as `null`. */
function orNull<TSchema extends v.GenericSchema>(schema: TSchema) {
	return v.nullish(schema, null);
}

/** A list the API may send as `null` (or omit) when empty, parsed as `[]`. */
function listOf<TItem extends v.GenericSchema>(item: TItem) {
	return v.nullish(v.array(item), () => []);
}

// Request Schema
export const PnrRequestSchema = v.object({
	pnr: v.pipe(v.string(), v.minLength(1, "PNR cannot be empty")),
});

// Airport Schema
export const AirportSchema = v.object({
	id: orNull(v.number()),
	airportName: orNull(v.string()),
	cityName: orNull(v.string()),
	countryName: orNull(v.string()),
	airportCode: v.pipe(
		v.string(),
		v.minLength(3, "Airport code must be 3 characters"),
		v.maxLength(3, "Airport code must be 3 characters"),
	),
	latitude: orNull(v.string()),
	longitude: orNull(v.string()),
	timezone: v.string(),
	type: orNull(v.string()),
	multi_terminal: orNull(v.string()),
});

// ISO 8601 datetime in the airport's local time, e.g. 2027-06-03T11:20:00.000+02:00
export const IsoTimestampSchema = v.pipe(
	v.string(),
	v.isoTimestamp("time must be an ISO 8601 timestamp"),
);

// Departure/Arrival Location Schema
export const LocationSchema = v.object({
	...AirportSchema.entries,
	time: IsoTimestampSchema,
	terminal: orNull(v.string()),
});

export const ArrivalLocationSchema = v.object({
	...LocationSchema.entries,
	dayOffset: orNull(v.number()),
});

// Aircraft Type Schema
export const AircraftTypeSchema = v.object({
	name: orNull(v.string()),
	code: orNull(v.string()),
});

// Distance Schema
export const DistanceSchema = v.object({
	miles: v.number(),
	km: v.number(),
});

// Flight Duration Schema
export const FlightDurationSchema = v.object({
	years: v.number(),
	months: v.number(),
	days: v.number(),
	hours: v.number(),
	minutes: v.number(),
});

// Transit Time Schema
export const TransitTimeSchema = v.object({
	hours: v.number(),
	minutes: v.number(),
});

// Booking Status Schema
export const StatusSchema = v.object({
	code: v.string(),
	name: v.string(),
});

// Operated By Schema
export const OperatedBySchema = v.object({
	airlineName: orNull(v.string()),
	iataCode: orNull(
		v.pipe(
			v.string(),
			v.minLength(2, "IATA code must be 2-3 characters"),
			v.maxLength(3, "IATA code must be 2-3 characters"),
		),
	),
	flightNo: orNull(v.string()),
});

// Flight Schema
export const FlightSchema = v.object({
	departingFrom: LocationSchema,
	arrivingAt: ArrivalLocationSchema,
	aircraftType: orNull(AircraftTypeSchema),
	distance: orNull(DistanceSchema),
	flightDuration: orNull(FlightDurationSchema),
	status: orNull(StatusSchema),
	operatedBy: orNull(OperatedBySchema),
	techStop: orNull(v.string()),
	airlineLocator: orNull(v.string()),
	carbonEmissions: orNull(v.number()),
	paxNo: orNull(v.number()),
	bookingClass: orNull(v.string()),
	flightNumber: v.string(),
	airlineLogo: orNull(v.string()),
	iataCode: v.pipe(
		v.string(),
		v.minLength(2, "IATA code must be 2-3 characters"),
		v.maxLength(3, "IATA code must be 2-3 characters"),
	),
	airlineName: v.string(),
	cabin: orNull(v.string()),
	transitTime: orNull(TransitTimeSchema),
});

// Seat Assignment Schema
export const SeatSchema = v.object({
	segment: v.string(),
	seat: v.string(),
});

// Passenger Schema
export const PassengerSchema = v.object({
	name: v.string(),
	type: orNull(v.string()),
	dob: orNull(v.string()),
	ticketNo: orNull(v.string()),
	seatNumbers: listOf(SeatSchema),
});

// API `success` string ("true", " Authorized "…) normalized to a boolean
export const SuccessFlagSchema = v.pipe(
	v.string(),
	v.trim(),
	v.toLowerCase(),
	v.transform((value) => API_SUCCESS_VALUES.has(value)),
);

// Success Response Schema
export const PnrResponseSchema = v.object({
	success: SuccessFlagSchema,
	data: v.object({
		flights: listOf(FlightSchema),
		passengers: listOf(PassengerSchema),
	}),
	remaining: v.number(),
});

// Error Response Schema
export const PnrErrorResponseSchema = v.object({
	error: v.string(),
	// Optional detail, e.g. the serialized jsonwebtoken error for a wrong token
	errorMessage: v.optional(v.string()),
});
